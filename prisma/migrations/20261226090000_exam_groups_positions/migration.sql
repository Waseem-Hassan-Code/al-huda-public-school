-- Additive: exams made together for many classes, a room per section,
-- results from chosen exams, positions only for passed students, tie order.
ALTER TABLE "exams" ADD COLUMN IF NOT EXISTS "groupId" TEXT;
CREATE INDEX IF NOT EXISTS "exams_groupId_idx" ON "exams"("groupId");

ALTER TABLE "exam_schedules" ADD COLUMN IF NOT EXISTS "sectionVenues" JSONB;

ALTER TABLE "result_rules" ADD COLUMN IF NOT EXISTS "selectedExams" JSONB;
ALTER TABLE "result_rules" ADD COLUMN IF NOT EXISTS "positionsPassedOnly" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS "exam_tie_orders" (
    "id" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "level" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "rank" INTEGER NOT NULL,
    "decidedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "exam_tie_orders_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "exam_tie_orders_scope_level_groupId_studentId_key" ON "exam_tie_orders"("scope", "level", "groupId", "studentId");
CREATE INDEX IF NOT EXISTS "exam_tie_orders_scope_idx" ON "exam_tie_orders"("scope");
