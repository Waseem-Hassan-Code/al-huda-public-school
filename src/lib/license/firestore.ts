// Firestore over its REST API (no Firebase SDK needed on the server).
//   Public calls use the project's web API key and are limited by the security
//   rules (docs: licence rules): a school can read only its own licence and ask for one.
//   Admin calls (super admin) use a Google service account and bypass the rules.
import { createSign } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";
import { FIREBASE_API_KEY, FIREBASE_PROJECT_ID } from "./config";

type Value =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { nullValue: null }
  | { timestampValue: string }
  | { mapValue: { fields?: Record<string, Value> } }
  | { arrayValue: { values?: Value[] } };

export type Plain = Record<string, unknown>;

function toValue(v: unknown): Value {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === "string") return { stringValue: v };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (v instanceof Date) return { timestampValue: v.toISOString() };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toValue) } };
  return { mapValue: { fields: toFields(v as Plain) } };
}
export function toFields(o: Plain): Record<string, Value> {
  const f: Record<string, Value> = {};
  for (const [k, v] of Object.entries(o)) if (v !== undefined) f[k] = toValue(v);
  return f;
}
function fromValue(v: Value): unknown {
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return v.doubleValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("timestampValue" in v) return v.timestampValue;
  if ("mapValue" in v) return fromFields(v.mapValue.fields ?? {});
  if ("arrayValue" in v) return (v.arrayValue.values ?? []).map(fromValue);
  return null;
}
export function fromFields(f: Record<string, Value>): Plain {
  const o: Plain = {};
  for (const [k, v] of Object.entries(f)) o[k] = fromValue(v);
  return o;
}
interface Doc {
  name: string;
  fields?: Record<string, Value>;
}
const idOf = (d: Doc) => d.name.slice(d.name.lastIndexOf("/") + 1);
const plainOf = (d: Doc) => ({ id: idOf(d), ...fromFields(d.fields ?? {}) });

export class FirestoreError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

async function request(url: string, init: RequestInit & { token?: string } = {}): Promise<unknown> {
  const { token, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(url, {
      ...rest,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(rest.headers ?? {}) },
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new FirestoreError("Could not reach Firebase. Check the internet connection.", 503);
  }
  const text = await res.text();
  const body = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const msg = (body as { error?: { message?: string } } | null)?.error?.message ?? `Firebase answered ${res.status}`;
    throw new FirestoreError(msg, res.status);
  }
  return body;
}

function base(projectId = FIREBASE_PROJECT_ID) {
  if (!projectId) throw new FirestoreError("Licences are not set up: add LICENSE_FIREBASE_PROJECT_ID and LICENSE_FIREBASE_API_KEY to .env", 500);
  return `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents`;
}
const keyParam = () => `key=${encodeURIComponent(FIREBASE_API_KEY)}`;

// ---------- public (a school's own web app) ----------

/** One document, or null when it does not exist. */
export async function publicGet(path: string): Promise<Plain | null> {
  try {
    return plainOf((await request(`${base()}/${path}?${keyParam()}`)) as Doc);
  } catch (e) {
    if (e instanceof FirestoreError && e.status === 404) return null;
    throw e;
  }
}

export async function publicCreate(collection: string, id: string, data: Plain): Promise<void> {
  await request(`${base()}/${collection}?documentId=${encodeURIComponent(id)}&${keyParam()}`, {
    method: "POST",
    body: JSON.stringify({ fields: toFields(data) }),
  });
}

/** Changes only the given fields of an existing document. */
export async function publicPatch(path: string, data: Plain): Promise<void> {
  const mask = Object.keys(data)
    .map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`)
    .join("&");
  await request(`${base()}/${path}?${mask}&currentDocument.exists=true&${keyParam()}`, {
    method: "PATCH",
    body: JSON.stringify({ fields: toFields(data) }),
  });
}

// ---------- admin (super admin, service account) ----------

interface ServiceAccount {
  client_email: string;
  private_key: string;
  project_id?: string;
  token_uri?: string;
}

function serviceAccount(): ServiceAccount {
  const inline = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  const file = process.env.FIREBASE_SERVICE_ACCOUNT_FILE;
  let raw: string | undefined = inline;
  if (!raw && file) {
    const p = isAbsolute(file) ? file : resolve(process.cwd(), file);
    if (!existsSync(p)) throw new FirestoreError(`Service account file not found: ${p}`, 500);
    raw = readFileSync(p, "utf8");
  }
  if (!raw) {
    throw new FirestoreError(
      "Super admin needs a Firebase service account. Download one (Firebase console > Project settings > Service accounts > Generate new private key) and set FIREBASE_SERVICE_ACCOUNT_FILE in .env.",
      500
    );
  }
  const sa = JSON.parse(raw) as ServiceAccount;
  if (!sa.client_email || !sa.private_key) throw new FirestoreError("The service account file is not valid", 500);
  return sa;
}

const b64url = (s: string | Buffer) => Buffer.from(s).toString("base64url");
const tokenCache = globalThis as { __licenseToken?: { token: string; until: number } };

async function adminToken(sa: ServiceAccount): Promise<string> {
  const c = tokenCache.__licenseToken;
  if (c && c.until > Date.now() + 60_000) return c.token;
  const aud = sa.token_uri || "https://oauth2.googleapis.com/token";
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${b64url(
    JSON.stringify({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/datastore", aud, iat: now, exp: now + 3600 })
  )}`;
  const signature = createSign("RSA-SHA256").update(unsigned).sign(sa.private_key);
  let res: Response;
  try {
    res = await fetch(aud, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${b64url(signature)}` }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new FirestoreError("Could not reach Google to sign in the service account", 503);
  }
  const body = (await res.json()) as { access_token?: string; expires_in?: number; error_description?: string };
  if (!res.ok || !body.access_token) throw new FirestoreError(`Service account sign-in failed: ${body.error_description ?? res.status}`, 500);
  tokenCache.__licenseToken = { token: body.access_token, until: Date.now() + (body.expires_in ?? 3600) * 1000 };
  return body.access_token;
}

async function admin() {
  const sa = serviceAccount();
  // The service account must belong to the licence project
  if (FIREBASE_PROJECT_ID && sa.project_id && sa.project_id !== FIREBASE_PROJECT_ID) {
    throw new FirestoreError(`The service account file is for project "${sa.project_id}", but LICENSE_FIREBASE_PROJECT_ID is "${FIREBASE_PROJECT_ID}"`, 500);
  }
  return { token: await adminToken(sa), root: base(sa.project_id || FIREBASE_PROJECT_ID) };
}

export async function adminList(collectionPath: string): Promise<Plain[]> {
  const { token, root } = await admin();
  const out: Plain[] = [];
  let pageToken = "";
  do {
    const r = (await request(`${root}/${collectionPath}?pageSize=300${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ""}`, { token })) as {
      documents?: Doc[];
      nextPageToken?: string;
    };
    for (const d of r.documents ?? []) out.push(plainOf(d));
    pageToken = r.nextPageToken ?? "";
  } while (pageToken);
  return out;
}

export async function adminGet(path: string): Promise<Plain | null> {
  const { token, root } = await admin();
  try {
    return plainOf((await request(`${root}/${path}`, { token })) as Doc);
  } catch (e) {
    if (e instanceof FirestoreError && e.status === 404) return null;
    throw e;
  }
}

/** Sets the given fields (creates the document when `create` is true). */
export async function adminPatch(path: string, data: Plain, create = false): Promise<void> {
  const { token, root } = await admin();
  const mask = Object.keys(data)
    .map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`)
    .join("&");
  await request(`${root}/${path}?${mask}${create ? "" : "&currentDocument.exists=true"}`, {
    method: "PATCH",
    token,
    body: JSON.stringify({ fields: toFields(data) }),
  });
}

export async function adminDelete(path: string): Promise<void> {
  const { token, root } = await admin();
  try {
    await request(`${root}/${path}`, { method: "DELETE", token });
  } catch (e) {
    if (!(e instanceof FirestoreError && e.status === 404)) throw e;
  }
}

export async function adminAdd(collectionPath: string, data: Plain): Promise<string> {
  const { token, root } = await admin();
  const d = (await request(`${root}/${collectionPath}`, { method: "POST", token, body: JSON.stringify({ fields: toFields(data) }) })) as Doc;
  return idOf(d);
}
