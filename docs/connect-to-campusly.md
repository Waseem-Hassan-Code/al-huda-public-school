# Connecting Al-Huda's server to Campusly

After this update, Al-Huda's web app links itself to Campusly when it starts.
Campusly makes Al-Huda its own database (`campusly_ahps`), the web app sends
all its data there, and after that the two stay in sync every 5 minutes.
Nobody has to type a link code.

## Before you update the server

Campusly's API must be reachable from Al-Huda's server at a public address
(for example `https://api.campusly.pk`). Your own PC's `http://127.0.0.1:4000`
does not work from another computer.

## On Al-Huda's server

1. `git pull`
2. Add these lines to the server's `.env` (keep the ones already there):

   ```
   CAMPUSLY_API_URL=https://<Campusly API address>
   CAMPUSLY_SERVICE_KEY=<same value as SERVICE_API_KEY in campusly/apps/api/.env>
   CAMPUSLY_SCHOOL_CODE=AHPS
   CLOUD_SYNC_AUTO=1
   ```

   Optional, so new photos go to the online bucket:

   ```
   S3_ENDPOINT=https://s3.eu-central-003.backblazeb2.com
   S3_REGION=eu-central-003
   S3_BUCKET=campusly
   S3_ACCESS_KEY_ID=<key ID>
   S3_SECRET_ACCESS_KEY=<application key>
   ```

3. `npx prisma migrate deploy` (adds the certificate designs table)
4. `npm run build`, then restart the web app.

About 15 seconds after it starts, the server log shows:

- `Cloud Sync: linked to Campusly as AHPS; sending all data`
- then `Cloud Sync: all data sent; syncing every few minutes from now on`

Progress is also on the **Cloud Sync** page. If Campusly cannot be reached,
it tries again every 10 minutes by itself.

## Good to know

- Al-Huda's own database stays where it is. Nothing is deleted; a copy goes to Campusly.
- Desktop apps that were linked to Al-Huda before this are unlinked once, because
  they belonged to the old Campusly copy. Link them again with the access key.
- The school's name on certificates and letters now comes from
  **Settings > School** (saved in the database). Check it once after the update.

## The online app for every school (optional, on the Campusly server)

The same web app can serve every school from one address:

```
MULTI_SCHOOL=1
NEXT_PUBLIC_MULTI_SCHOOL=1
DATABASE_URL=<the Campusly PostgreSQL server, Al-Huda's original database>
CAMPUSLY_PLATFORM_DATABASE_URL=<the same, with ?schema=campusly>
```

Staff then sign in with their school code (for example AHPS), username and
password, and only ever see their own school's data. In this mode the web app
does not run its own Cloud Sync, and the timed jobs (/api/cron/...) still work
for one school only, so call them from each school's own server for now.
