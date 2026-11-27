import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasPermission, Permission } from "@/lib/permissions";
import { readCsv, readXlsx } from "@/lib/xlsx-lite";
import { checkRows, emptyRow, ImportRow, loadClasses, mapHeaders } from "@/lib/student-import";

const MAX_ROWS = 2000;

// POST (multipart "file") - Reads the uploaded sheet and checks every row
// without saving anything. Returns the rows with their status for the preview.
export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.CREATE_STUDENT)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!file || typeof file === "string") return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    if (file.size > 10 * 1024 * 1024) return NextResponse.json({ error: "File is larger than 10 MB" }, { status: 400 });

    const buf = Buffer.from(await file.arrayBuffer());
    const name = file.name.toLowerCase();
    let rows: string[][];
    if (name.endsWith(".csv")) rows = readCsv(buf.toString("utf8"));
    else if (name.endsWith(".xlsx")) rows = readXlsx(buf, "Students").rows;
    else if (name.endsWith(".xls"))
      return NextResponse.json({ error: "Old .xls files aren't supported. In Excel use File > Save As > Excel Workbook (.xlsx)." }, { status: 400 });
    else return NextResponse.json({ error: "Upload an Excel (.xlsx) or CSV file" }, { status: 400 });

    // Header: the first row that maps to at least two known columns
    let headerIdx = rows.findIndex((r) => mapHeaders(r).map.filter(Boolean).length >= 2);
    if (headerIdx < 0) {
      return NextResponse.json(
        { error: "Couldn't find the column headings. Use the downloaded template, or keep its heading row." },
        { status: 400 }
      );
    }
    const { map, unknown } = mapHeaders(rows[headerIdx]);
    const dataRows: { line: number; data: ImportRow }[] = [];
    for (let i = headerIdx + 1; i < rows.length; i++) {
      const r = rows[i] ?? [];
      if (!r.some((v) => (v ?? "").toString().trim())) continue; // empty row
      const data = emptyRow();
      map.forEach((key, c) => {
        if (key) data[key] = (r[c] ?? "").toString().trim();
      });
      // The template's example row, if it was left in
      if (data.guardianCnic === "14201-1234567-1" && data.fatherName === "Muhammad Khan") continue;
      dataRows.push({ line: i + 1, data });
    }
    if (dataRows.length === 0) return NextResponse.json({ error: "The sheet has no student rows" }, { status: 400 });
    if (dataRows.length > MAX_ROWS) {
      return NextResponse.json({ error: `Up to ${MAX_ROWS} students per file. Split the sheet and upload in parts.` }, { status: 400 });
    }
    const checked = await checkRows(dataRows, await loadClasses());
    return NextResponse.json({
      rows: checked,
      columnsFound: map.filter(Boolean).length,
      unknownColumns: unknown,
    });
  } catch (error) {
    console.error("Student import check error:", error);
    return NextResponse.json({ error: (error as Error).message || "Could not read the file" }, { status: 400 });
  }
}
