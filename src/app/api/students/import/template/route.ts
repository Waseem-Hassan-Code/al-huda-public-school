import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasPermission, Permission } from "@/lib/permissions";
import { writeXlsx } from "@/lib/xlsx-lite";
import { IMPORT_COLUMNS, loadClasses } from "@/lib/student-import";

// GET - Excel template for bulk student import, with this school's classes and
// sections as dropdowns and an instructions sheet.
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.CREATE_STUDENT)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const classes = await loadClasses();
  const sectionNames = [...new Set(classes.flatMap((c) => c.sections.map((s) => s.name)))].sort();
  const lists: Record<string, string[]> = {
    Class: classes.map((c) => c.name),
    Section: sectionNames,
    Gender: ["Male", "Female"],
    "Fee Plan": ["Monthly", "Session"],
    "Guardian Relation": ["Father", "Mother", "Brother", "Sister", "Uncle", "Aunt", "Grandfather", "Grandmother", "Guardian", "Other"],
    Religion: ["Islam", "Christianity", "Hinduism", "Sikhism", "Other"],
    "Blood Group": ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"],
  };
  const listNames = Object.keys(lists);
  const listRows: string[][] = [listNames];
  const maxLen = Math.max(...listNames.map((k) => lists[k].length));
  for (let i = 0; i < maxLen; i++) listRows.push(listNames.map((k) => lists[k][i] ?? ""));

  const colLetter = (i: number) => String.fromCharCode(65 + i);
  const dropdowns = IMPORT_COLUMNS.flatMap((c, col) => {
    const li = listNames.indexOf(c.header);
    if (li < 0 || lists[c.header].length === 0) return [];
    return [{ col, formula: `Lists!$${colLetter(li)}$2:$${colLetter(li)}$${lists[c.header].length + 1}` }];
  });

  const example = IMPORT_COLUMNS.map((c) => {
    if (c.key === "className") return classes[0]?.name ?? c.example ?? "";
    if (c.key === "sectionName") return classes[0]?.sections[0]?.name ?? c.example ?? "";
    return c.example ?? "";
  });

  const instructions: (string | number)[][] = [
    ["How to fill the student import sheet"],
    [""],
    ["1. Fill one student per row on the Students sheet, starting from row 2. Delete the example row first."],
    ["2. Every column is optional. Only the student's name is needed; leave anything you don't know empty."],
    ["3. Leave Registration No empty to create it automatically. Rows whose registration no already exists are skipped."],
    ["4. Pick Class, Section, Gender and Fee Plan from the dropdowns so they match the app exactly."],
    ["5. Previous Balance becomes the student's opening balance (unpaid dues from before)."],
    ["6. Fee Plan: Monthly uses Monthly Fee; Session uses Session Fee for the whole session."],
    ["7. Students with the same Guardian CNIC are linked as brothers and sisters."],
    ["8. Save the file as Excel (.xlsx) and upload it on Students > Bulk Import. You'll see a check before anything is saved."],
    [""],
    ["Column", "What to enter"],
    ...IMPORT_COLUMNS.map((c) => [c.header, c.note || "-"]),
  ];

  const file = writeXlsx([
    {
      name: "Students",
      header: true,
      rows: [IMPORT_COLUMNS.map((c) => c.header), example],
      widths: IMPORT_COLUMNS.map((c) => c.width),
      textColumns: IMPORT_COLUMNS.flatMap((c, i) => (c.text ? [i] : [])),
      highlightColumns: IMPORT_COLUMNS.flatMap((c, i) => (["firstName", "className", "guardianPhone", "previousBalance"].includes(c.key) ? [i] : [])),
      dropdowns,
      formatRows: 1000,
    },
    { name: "Instructions", rows: instructions, widths: [22, 95], boldRows: [0, 11] },
    { name: "Lists", header: true, rows: listRows, widths: listNames.map(() => 18) },
  ]);

  return new NextResponse(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="student-import-template.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
