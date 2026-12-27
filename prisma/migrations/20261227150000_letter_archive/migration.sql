-- Additive: the school's own copy of applications from the Campusly app
CREATE TABLE IF NOT EXISTS "letter_archive" (
    "id" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "studentName" TEXT NOT NULL,
    "classLabel" TEXT,
    "fromName" TEXT NOT NULL,
    "fromRole" TEXT NOT NULL,
    "toKind" TEXT NOT NULL,
    "toName" TEXT NOT NULL,
    "lastBy" TEXT NOT NULL,
    "lastMessageAt" TIMESTAMP(3) NOT NULL,
    "familyReadAt" TIMESTAMP(3),
    "staffReadAt" TIMESTAMP(3),
    "closedByName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL,
    "serverUpdatedAt" TIMESTAMP(3) NOT NULL,
    "goneFromServer" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "letter_archive_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "letter_archive_toKind_status_lastMessageAt_idx" ON "letter_archive"("toKind", "status", "lastMessageAt");
CREATE INDEX IF NOT EXISTS "letter_archive_serverUpdatedAt_idx" ON "letter_archive"("serverUpdatedAt");

CREATE TABLE IF NOT EXISTS "letter_archive_messages" (
    "id" TEXT NOT NULL,
    "letterId" TEXT NOT NULL,
    "authorKind" TEXT NOT NULL,
    "authorName" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "letter_archive_messages_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "letter_archive_messages_letterId_createdAt_idx" ON "letter_archive_messages"("letterId", "createdAt");
DO $$ BEGIN
  ALTER TABLE "letter_archive_messages" ADD CONSTRAINT "letter_archive_messages_letterId_fkey" FOREIGN KEY ("letterId") REFERENCES "letter_archive"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
