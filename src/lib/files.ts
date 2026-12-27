// Uploaded pictures (student, teacher and user photos) in the private online
// bucket (Backblaze B2), one folder per school: schools/<school code>/...
// Only used when the S3_* settings are in .env; otherwise pictures stay in
// public/uploads as before. A picture is opened through /api/files/..., which
// checks that it belongs to the signed-in school and then sends a signed link.
//
// .env:  S3_ENDPOINT, S3_REGION, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY
import { ObjectStore } from "./object-store";
import { CAMPUSLY_SCHOOL_CODE } from "./campusly";
import { MULTI_SCHOOL, requestSchoolCode } from "./tenant";

let store: ObjectStore | null | undefined;

export function bucket(): ObjectStore | null {
  if (store !== undefined) return store;
  const e = process.env;
  try {
    store =
      e.S3_ENDPOINT && e.S3_REGION && e.S3_BUCKET && e.S3_ACCESS_KEY_ID && e.S3_SECRET_ACCESS_KEY
        ? new ObjectStore({ endpoint: e.S3_ENDPOINT, region: e.S3_REGION, bucket: e.S3_BUCKET, accessKeyId: e.S3_ACCESS_KEY_ID, secretAccessKey: e.S3_SECRET_ACCESS_KEY })
        : null;
  } catch {
    store = null;
  }
  return store;
}

/** The folder of the school on this request (online app) or of this web app (one school) */
export async function schoolFolder(): Promise<string | null> {
  const code = MULTI_SCHOOL ? await requestSchoolCode() : String(CAMPUSLY_SCHOOL_CODE);
  return code && /^[A-Z0-9_-]{2,40}$/i.test(code) ? `schools/${code.toUpperCase()}/` : null;
}

/** Path saved in the database for a file in the bucket */
export const filePath = (key: string) => `/api/files/${key}`;
