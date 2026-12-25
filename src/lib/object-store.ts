// A small S3 client, the same as the Campusly API's (Backblaze B2 speaks the same language): uploads a file and
// makes short-lived signed download links. AWS Signature V4 with Node's crypto,
// so no extra package is needed.
import { createHash, createHmac } from "node:crypto";

export interface ObjectStoreConfig {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
}

const sha = (d: string | Buffer) => createHash("sha256").update(d).digest("hex");
const hmac = (k: string | Buffer, d: string) => createHmac("sha256", k).update(d).digest();
/** S3 wants every character but A-Z a-z 0-9 - _ . ~ encoded (and "/" kept in paths) */
const enc = (s: string, keepSlash = false) =>
  encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`).replace(keepSlash ? /%2F/g : /$^/, "/");
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");

export class ObjectStore {
  private readonly host: string;
  private readonly origin: string;

  constructor(private readonly c: ObjectStoreConfig) {
    const u = new URL(c.endpoint);
    this.host = u.host;
    this.origin = `${u.protocol}//${u.host}`;
  }

  private key(day: string) {
    let k = hmac(`AWS4${this.c.secretAccessKey}`, day);
    for (const part of [this.c.region, "s3", "aws4_request"]) k = hmac(k, part);
    return k;
  }

  private path(key: string) {
    return `/${enc(this.c.bucket)}/${enc(key, true)}`;
  }

  /** Uploads (or replaces) one file */
  async put(key: string, body: Buffer, contentType: string): Promise<void> {
    const now = stamp(new Date());
    const day = now.slice(0, 8);
    const payload = sha(body);
    const headers: Record<string, string> = { "content-type": contentType, host: this.host, "x-amz-content-sha256": payload, "x-amz-date": now };
    const names = Object.keys(headers).sort();
    const canonical = ["PUT", this.path(key), "", names.map((n) => `${n}:${headers[n]}\n`).join(""), names.join(";"), payload].join("\n");
    const scope = `${day}/${this.c.region}/s3/aws4_request`;
    const toSign = ["AWS4-HMAC-SHA256", now, scope, sha(canonical)].join("\n");
    const signature = createHmac("sha256", this.key(day)).update(toSign).digest("hex");
    const { host: _host, ...send } = headers;
    const res = await fetch(`${this.origin}${this.path(key)}`, {
      method: "PUT",
      headers: { ...send, Authorization: `AWS4-HMAC-SHA256 Credential=${this.c.accessKeyId}/${scope}, SignedHeaders=${names.join(";")}, Signature=${signature}` },
      body: new Uint8Array(body),
    });
    if (!res.ok) throw new Error(`File storage answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
  }

  /**
   * Downloads a file through this server (signed in the request headers, the same
   * way uploads are). A Range is passed on for videos.
   */
  async get(key: string, range?: string): Promise<Response> {
    const now = stamp(new Date());
    const day = now.slice(0, 8);
    const payload = sha("");
    const headers: Record<string, string> = { host: this.host, "x-amz-content-sha256": payload, "x-amz-date": now };
    const names = Object.keys(headers).sort();
    const canonical = ["GET", this.path(key), "", names.map((n) => `${n}:${headers[n]}\n`).join(""), names.join(";"), payload].join("\n");
    const scope = `${day}/${this.c.region}/s3/aws4_request`;
    const toSign = ["AWS4-HMAC-SHA256", now, scope, sha(canonical)].join("\n");
    const signature = createHmac("sha256", this.key(day)).update(toSign).digest("hex");
    const { host: _host, ...send } = headers;
    return fetch(`${this.origin}${this.path(key)}`, {
      headers: {
        ...send,
        ...(range ? { Range: range } : {}),
        Authorization: `AWS4-HMAC-SHA256 Credential=${this.c.accessKeyId}/${scope}, SignedHeaders=${names.join(";")}, Signature=${signature}`,
      },
      signal: AbortSignal.timeout(60_000),
    });
  }

  /**
   * A signed link to download a file. Signed from the start of the hour and valid
   * for two hours, so the link stays the same all hour (phones can cache it) and
   * always has at least an hour left.
   */
  signedGet(key: string, now = new Date()): string {
    const start = new Date(Math.floor(now.getTime() / 3_600_000) * 3_600_000);
    const date = stamp(start);
    const day = date.slice(0, 8);
    const scope = `${day}/${this.c.region}/s3/aws4_request`;
    const q: [string, string][] = [
      ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
      ["X-Amz-Credential", `${this.c.accessKeyId}/${scope}`],
      ["X-Amz-Date", date],
      ["X-Amz-Expires", "7200"],
      ["X-Amz-SignedHeaders", "host"],
    ];
    const query = q
      .map(([k, v]) => `${enc(k)}=${enc(v)}`)
      .sort()
      .join("&");
    const canonical = ["GET", this.path(key), query, `host:${this.host}\n`, "host", "UNSIGNED-PAYLOAD"].join("\n");
    const toSign = ["AWS4-HMAC-SHA256", date, scope, sha(canonical)].join("\n");
    const signature = createHmac("sha256", this.key(day)).update(toSign).digest("hex");
    return `${this.origin}${this.path(key)}?${query}&X-Amz-Signature=${signature}`;
  }
}
