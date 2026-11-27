import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, Permission } from "@/lib/permissions";
import { logTransaction } from "@/lib/transaction-log";
import { CheckedRow, checkRows, importRow, ImportResult, loadClasses } from "@/lib/student-import";

// POST - Saves a batch of rows from the import preview.
// Body: { rows: CheckedRow[] (up to 50), academicYearId?, createVouchers? }
// Rows are checked again here so nothing already in the system is added twice.
export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.CREATE_STUDENT)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const incoming: CheckedRow[] = Array.isArray(body.rows) ? body.rows.slice(0, 50) : [];
    if (incoming.length === 0) return NextResponse.json({ error: "No rows to import" }, { status: 400 });

    const academicYear = body.academicYearId
      ? await prisma.academicYear.findFirst({ where: { id: String(body.academicYearId), isActive: true } })
      : await prisma.academicYear.findFirst({ where: { isCurrent: true } });
    if (!academicYear) {
      return NextResponse.json({ error: "No active academic session. Set one up on the Academic Sessions page first." }, { status: 400 });
    }

    const rechecked = await checkRows(
      incoming.map((r) => ({ line: r.line, data: r.data })),
      await loadClasses()
    );
    const results: ImportResult[] = [];
    for (const row of rechecked) {
      if (row.status === "skip" || row.status === "error") {
        results.push({ line: row.line, status: "skipped", message: row.messages[0] ?? "Skipped", name: row.name });
        continue;
      }
      results.push(
        await importRow(row, { academicYear, createdById: session.user.id, createVouchers: body.createVouchers !== false })
      );
    }

    const created = results.filter((r) => r.status === "created");
    if (created.length) {
      await logTransaction({
        action: "CREATE",
        entityType: "STUDENT",
        entityId: academicYear.id,
        userId: session.user.id,
        details: {
          type: "BULK_IMPORT",
          session: academicYear.name,
          created: created.map((r) => ({ registrationNo: r.registrationNo, name: r.name })),
        },
      });
    }
    return NextResponse.json({ results });
  } catch (error) {
    console.error("Student import error:", error);
    return NextResponse.json({ error: "Import failed" }, { status: 500 });
  }
}
