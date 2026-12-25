import { requestBrand } from "@/lib/web-brand-server";
const emailDomain = async () => studentEmailDomain((await requestBrand()).code);
import { studentEmailDomain } from "@/lib/web-brand";
// Bulk student import from Excel: column definitions, row checks and creation.
// Every column is optional; a row only needs some name for the student.

import { FeeStatus, FeeType, Gender, Prisma, Religion, BloodGroup } from "@prisma/client";
import { prisma } from "./prisma";
import { getNextSequenceValue } from "./sequences";
import { createSessionFeeVoucher } from "./session-fee";
import { cnicDigits, linkFamilyByCnic } from "./family-link";

export interface ImportColumn {
  key: keyof ImportRow;
  header: string;
  width: number;
  /** Other header spellings accepted when reading a sheet */
  aliases?: string[];
  text?: boolean;
  example?: string;
  note: string;
}

export interface ImportRow {
  registrationNo: string;
  firstName: string;
  lastName: string;
  gender: string;
  dateOfBirth: string;
  cnic: string;
  className: string;
  sectionName: string;
  rollNo: string;
  admissionDate: string;
  fatherName: string;
  guardianName: string;
  guardianRelation: string;
  guardianCnic: string;
  guardianPhone: string;
  guardianWhatsapp: string;
  studentPhone: string;
  address: string;
  city: string;
  religion: string;
  bloodGroup: string;
  feePlan: string;
  monthlyFee: string;
  sessionFee: string;
  previousBalance: string;
  previousSchool: string;
  remarks: string;
}

export const IMPORT_COLUMNS: ImportColumn[] = [
  { key: "registrationNo", header: "Registration No", width: 18, text: true, aliases: ["reg no", "reg #", "registration number", "admission no"], example: "", note: "Leave empty to create one automatically" },
  { key: "firstName", header: "First Name", width: 16, aliases: ["student name", "name", "student first name"], example: "Ahmad", note: "Student's first name (or the full name)" },
  { key: "lastName", header: "Last Name", width: 16, aliases: ["surname", "student last name"], example: "Khan", note: "" },
  { key: "gender", header: "Gender", width: 10, example: "Male", note: "Male or Female" },
  { key: "dateOfBirth", header: "Date of Birth", width: 14, text: true, aliases: ["dob", "birth date"], example: "2014-03-21", note: "YYYY-MM-DD or DD/MM/YYYY" },
  { key: "cnic", header: "B-Form / CNIC", width: 18, text: true, aliases: ["bform", "b form", "student cnic", "cnic"], example: "", note: "" },
  { key: "className", header: "Class", width: 14, aliases: ["grade"], example: "Class 5", note: "Class name from the list, or just the grade: 12, 12th, Twelve, Class 12 all work" },
  { key: "sectionName", header: "Section", width: 10, example: "A", note: "Section of that class" },
  { key: "rollNo", header: "Roll No", width: 9, text: true, aliases: ["roll number"], example: "", note: "Leave empty to number automatically" },
  { key: "admissionDate", header: "Admission Date", width: 15, text: true, aliases: ["date of admission"], example: "", note: "Defaults to today" },
  { key: "fatherName", header: "Father Name", width: 18, aliases: ["father's name", "father"], example: "Muhammad Khan", note: "" },
  { key: "guardianName", header: "Guardian Name", width: 18, aliases: ["parent name"], example: "", note: "Defaults to the father's name" },
  { key: "guardianRelation", header: "Guardian Relation", width: 14, aliases: ["relation", "relationship"], example: "Father", note: "Father, Mother, Brother, Uncle, Grandfather, Other" },
  { key: "guardianCnic", header: "Guardian CNIC", width: 18, text: true, aliases: ["father cnic", "parent cnic"], example: "14201-1234567-1", note: "Same CNIC links brothers and sisters as siblings" },
  { key: "guardianPhone", header: "Guardian Phone", width: 15, text: true, aliases: ["phone", "parent phone", "father phone", "contact", "mobile"], example: "0300-1234567", note: "Used for emergencies, complaints and fee reminders" },
  { key: "guardianWhatsapp", header: "WhatsApp", width: 15, text: true, aliases: ["whatsapp number"], example: "", note: "Defaults to the guardian phone" },
  { key: "studentPhone", header: "Student Phone", width: 15, text: true, example: "", note: "" },
  { key: "address", header: "Address", width: 26, example: "Meithakheil, Karak", note: "" },
  { key: "city", header: "City", width: 12, example: "Karak", note: "" },
  { key: "religion", header: "Religion", width: 11, example: "", note: "Islam (default), Christianity, Hinduism, Sikhism, Other" },
  { key: "bloodGroup", header: "Blood Group", width: 11, example: "", note: "A+, A-, B+, B-, O+, O-, AB+, AB-" },
  { key: "feePlan", header: "Fee Plan", width: 11, aliases: ["plan"], example: "Monthly", note: "Monthly or Session. Filling Session Fee alone also means Session" },
  { key: "monthlyFee", header: "Monthly Fee", width: 12, aliases: ["tuition fee", "monthly tuition"], example: "2500", note: "Monthly tuition (Monthly plan)" },
  { key: "sessionFee", header: "Session Fee", width: 12, example: "", note: "Agreed fee for the whole session (Session plan)" },
  { key: "previousBalance", header: "Previous Balance", width: 15, aliases: ["opening balance", "previous dues", "arrears", "balance"], example: "0", note: "Unpaid dues from before; becomes the opening balance" },
  { key: "previousSchool", header: "Previous School", width: 20, example: "", note: "" },
  { key: "remarks", header: "Remarks", width: 24, aliases: ["notes"], example: "", note: "" },
];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Maps a sheet's header row to our column keys (by header text or alias). */
export function mapHeaders(header: string[]): { map: (keyof ImportRow | null)[]; unknown: string[] } {
  const lookup = new Map<string, keyof ImportRow>();
  for (const c of IMPORT_COLUMNS) {
    lookup.set(norm(c.header), c.key);
    for (const a of c.aliases ?? []) if (!lookup.has(norm(a))) lookup.set(norm(a), c.key);
  }
  const used = new Set<string>();
  const unknown: string[] = [];
  const map = header.map((h) => {
    const k = lookup.get(norm(h ?? ""));
    if (!k || used.has(k)) {
      if ((h ?? "").trim()) unknown.push(h.trim());
      return null;
    }
    used.add(k);
    return k;
  });
  return { map, unknown };
}

export function emptyRow(): ImportRow {
  return Object.fromEntries(IMPORT_COLUMNS.map((c) => [c.key, ""])) as unknown as ImportRow;
}

// ---------------------------------------------------------------------------
// Value parsing
// ---------------------------------------------------------------------------

/** Excel serial date, YYYY-MM-DD, DD/MM/YYYY or DD-MM-YYYY → Date */
export function parseDate(v: string): Date | null {
  const s = (v || "").trim();
  if (!s) return null;
  if (/^\d+(\.\d+)?$/.test(s)) {
    const n = parseFloat(s);
    if (n > 1000 && n < 80000) return new Date(Math.round((n - 25569) * 86400000));
    return null;
  }
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s);
  if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/.exec(s);
  if (m) {
    const y = +m[3] < 100 ? 2000 + +m[3] : +m[3];
    return new Date(Date.UTC(y, +m[2] - 1, +m[1]));
  }
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

/** Phone numbers typed into Excel lose the leading 0 (3001234567 → 0300-1234567). */
export function cleanPhone(v: string): string {
  let d = (v || "").replace(/[^\d+]/g, "");
  if (!d) return "";
  if (d.startsWith("+92")) d = "0" + d.slice(3);
  else if (d.startsWith("92") && d.length === 12) d = "0" + d.slice(2);
  if (/^3\d{9}$/.test(d)) d = "0" + d;
  return /^03\d{9}$/.test(d) ? `${d.slice(0, 4)}-${d.slice(4)}` : d;
}

export function cleanCnic(v: string): string {
  const d = cnicDigits(v);
  return d.length === 13 ? `${d.slice(0, 5)}-${d.slice(5, 12)}-${d.slice(12)}` : (v || "").trim();
}

const money = (v: string) => {
  const n = parseFloat((v || "").replace(/[^\d.-]/g, ""));
  return isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
};

const GENDERS: Record<string, Gender> = { m: "MALE", male: "MALE", boy: "MALE", f: "FEMALE", female: "FEMALE", girl: "FEMALE" };
const RELIGIONS: Record<string, Religion> = {
  islam: "ISLAM", muslim: "ISLAM", christianity: "CHRISTIANITY", christian: "CHRISTIANITY",
  hinduism: "HINDUISM", hindu: "HINDUISM", sikhism: "SIKHISM", sikh: "SIKHISM", other: "OTHER",
};
const BLOOD: Record<string, BloodGroup> = {
  "a+": "A_POSITIVE", "a-": "A_NEGATIVE", "b+": "B_POSITIVE", "b-": "B_NEGATIVE",
  "o+": "O_POSITIVE", "o-": "O_NEGATIVE", "ab+": "AB_POSITIVE", "ab-": "AB_NEGATIVE",
};
const RELATIONS = ["FATHER", "MOTHER", "BROTHER", "SISTER", "UNCLE", "AUNT", "GRANDFATHER", "GRANDMOTHER", "GUARDIAN", "OTHER"];

// ---------------------------------------------------------------------------
// Checking rows
// ---------------------------------------------------------------------------

export interface ClassInfo {
  id: string;
  name: string;
  displayOrder?: number | null;
  sections: { id: string; name: string }[];
}

export interface CheckedRow {
  /** Row number in the sheet (1-based, header is row 1) */
  line: number;
  data: ImportRow;
  status: "ok" | "warning" | "skip" | "error";
  messages: string[];
  classId: string | null;
  sectionId: string | null;
  feePlan: "MONTHLY" | "SESSION";
  name: string;
}

// "Class 12", "Grade 12", "12", "12th", "Twelve", "Twelfth" (and common misspellings
// like "Twelveth", "Elevent") all mean grade 12. Playgroup, Nursery and Prep/KG too.
const GRADE_WORDS: [RegExp, string][] = [
  [/^(pg|playgroup|playgrp|play)$/, "pg"],
  [/^(nursery|nur|nurs)$/, "nursery"],
  [/^(prep|kg|kindergarten|kindergarden|ukg|lkg|prepratory|preparatory)$/, "prep"],
  [/^(one|first|1st)$/, "1"],
  [/^(two|second|2nd)$/, "2"],
  [/^(three|third|3rd)$/, "3"],
  [/^(four|fourth|forth|4th)$/, "4"],
  [/^(five|fifth|fiveth|5th)$/, "5"],
  [/^(six|sixth|6th)$/, "6"],
  [/^(seven|seventh|7th)$/, "7"],
  [/^(eight|eighth|eigth|eightth|8th)$/, "8"],
  [/^(nine|ninth|nineth|9th)$/, "9"],
  [/^(ten|tenth|10th)$/, "10"],
  [/^(eleven|eleventh|elevent|elevnth|11th)$/, "11"],
  [/^(twelve|twelfth|twelveth|twelvth|12th)$/, "12"],
];
const classKey = (s: string) => {
  let k = norm(s).replace(/^(class|grade)/, "");
  k = k.replace(/^0+(\d)/, "$1").replace(/^(\d+)(st|nd|rd|th)$/, "$1");
  for (const [re, v] of GRADE_WORDS) if (re.test(k)) return v;
  return k;
};

/** Finds the class for a sheet value: by name first, then by grade number or word. */
export function findClass(classes: ClassInfo[], value: string): ClassInfo | undefined {
  const v = value.trim();
  if (!v) return undefined;
  const exact = classes.find((c) => norm(c.name) === norm(v));
  if (exact) return exact;
  const key = classKey(v);
  const byName = classes.find((c) => classKey(c.name) === key);
  if (byName) return byName;
  // A plain number also matches the class's grade (its order in the class list)
  if (/^\d+$/.test(key)) return classes.find((c) => c.displayOrder != null && String(c.displayOrder) === key);
  return undefined;
}

export async function loadClasses(): Promise<ClassInfo[]> {
  const classes = await prisma.class.findMany({
    select: { id: true, name: true, displayOrder: true, sections: { select: { id: true, name: true } } },
    orderBy: { name: "asc" },
  });
  return classes;
}

/** Checks rows against the database (classes, existing students, duplicates). */
export async function checkRows(rows: { line: number; data: ImportRow }[], classes: ClassInfo[]): Promise<CheckedRow[]> {
  const regNos = rows.map((r) => r.data.registrationNo.trim()).filter(Boolean);
  const existing = new Set(
    (await prisma.student.findMany({ where: { registrationNo: { in: regNos } }, select: { registrationNo: true } })).map(
      (s) => s.registrationNo.toLowerCase()
    )
  );
  // Same name + father already in the school (when no reg no is given)
  // (a school has a few thousand students at most, so all names are loaded)
  const sameName = await prisma.student.findMany({
    select: { firstName: true, lastName: true, fatherName: true },
  });
  const personKey = (f: string, l: string, fa: string) => `${norm(f)}|${norm(l)}|${norm(fa)}`;
  const known = new Set(sameName.map((s) => personKey(s.firstName, s.lastName, s.fatherName)));

  const seenReg = new Set<string>();
  const seenPerson = new Set<string>();
  const out: CheckedRow[] = [];

  for (const { line, data: raw } of rows) {
    const d = { ...raw };
    const messages: string[] = [];
    let status: CheckedRow["status"] = "ok";
    const warn = (m: string) => {
      messages.push(m);
      if (status === "ok") status = "warning";
    };

    // Name: a full name in First Name is split into first + last
    if (!d.firstName.trim() && d.lastName.trim()) {
      d.firstName = d.lastName;
      d.lastName = "";
    }
    if (d.firstName.trim() && !d.lastName.trim() && d.firstName.trim().includes(" ")) {
      const parts = d.firstName.trim().split(/\s+/);
      d.firstName = parts.shift() ?? "";
      d.lastName = parts.join(" ");
    }
    const name = `${d.firstName} ${d.lastName}`.trim();
    if (!name) {
      out.push({ line, data: d, status: "error", messages: ["No student name"], classId: null, sectionId: null, feePlan: "MONTHLY", name: "" });
      continue;
    }

    // Registration number
    const reg = d.registrationNo.trim();
    if (reg) {
      if (existing.has(reg.toLowerCase())) {
        out.push({ line, data: d, status: "skip", messages: [`Registration no ${reg} already exists`], classId: null, sectionId: null, feePlan: "MONTHLY", name });
        continue;
      }
      if (seenReg.has(reg.toLowerCase())) {
        out.push({ line, data: d, status: "skip", messages: [`Registration no ${reg} appears twice in the sheet`], classId: null, sectionId: null, feePlan: "MONTHLY", name });
        continue;
      }
      seenReg.add(reg.toLowerCase());
    } else {
      const pk = personKey(d.firstName, d.lastName, d.fatherName);
      if (d.fatherName.trim() && known.has(pk)) {
        out.push({ line, data: d, status: "skip", messages: ["A student with this name and father name already exists"], classId: null, sectionId: null, feePlan: "MONTHLY", name });
        continue;
      }
      if (d.fatherName.trim() && seenPerson.has(pk)) {
        out.push({ line, data: d, status: "skip", messages: ["Same student appears twice in the sheet"], classId: null, sectionId: null, feePlan: "MONTHLY", name });
        continue;
      }
      seenPerson.add(pk);
      messages.push("Registration no will be created");
    }

    // Class and section
    let classId: string | null = null;
    let sectionId: string | null = null;
    if (d.className.trim()) {
      const cls = findClass(classes, d.className);
      if (!cls) warn(`Class "${d.className}" not found: student added without a class`);
      else {
        classId = cls.id;
        if (d.sectionName.trim()) {
          const sec = cls.sections.find((s) => norm(s.name) === norm(d.sectionName));
          if (!sec) warn(`Section "${d.sectionName}" not found in ${cls.name}`);
          else sectionId = sec.id;
        } else if (cls.sections.length === 1) {
          sectionId = cls.sections[0].id;
        }
      }
    }

    // Values that couldn't be read
    if (d.dateOfBirth.trim() && !parseDate(d.dateOfBirth)) warn(`Date of birth "${d.dateOfBirth}" not understood`);
    if (d.admissionDate.trim() && !parseDate(d.admissionDate)) warn(`Admission date "${d.admissionDate}" not understood, today used`);
    if (d.gender.trim() && !GENDERS[d.gender.trim().toLowerCase()]) warn(`Gender "${d.gender}" not understood`);
    if (d.guardianCnic.trim() && cnicDigits(d.guardianCnic).length !== 13) warn("Guardian CNIC isn't 13 digits, so siblings can't be linked");

    // Fee plan
    const planText = d.feePlan.trim().toLowerCase();
    const feePlan: "MONTHLY" | "SESSION" =
      planText.startsWith("s") || planText.includes("year") || (!planText && money(d.sessionFee) > 0 && money(d.monthlyFee) === 0)
        ? "SESSION"
        : "MONTHLY";
    if (feePlan === "SESSION" && money(d.sessionFee) === 0) warn("Session plan without a session fee amount");

    if (!d.guardianPhone.trim() && !d.guardianWhatsapp.trim() && !d.studentPhone.trim()) messages.push("No contact number");

    out.push({ line, data: d, status, messages, classId, sectionId, feePlan, name });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Creating a student
// ---------------------------------------------------------------------------

export interface ImportOptions {
  academicYear: { id: string; name: string; startDate: Date; endDate: Date };
  createdById: string;
  createVouchers: boolean;
}

export interface ImportResult {
  line: number;
  status: "created" | "skipped" | "failed";
  message: string;
  studentId?: string;
  registrationNo?: string;
  name?: string;
}

async function uniqueEmail(first: string, last: string): Promise<string> {
  const base =
    [first, last].map((s) => (s || "").toLowerCase().replace(/[^a-z0-9]/g, "")).filter(Boolean).join(".") || "student";
  let email = `${base}@${await emailDomain()}`;
  for (let i = 1; await prisma.student.findFirst({ where: { email }, select: { id: true } }); i++) {
    email = `${base}${i}@${await emailDomain()}`;
  }
  return email;
}

/** Creates one checked row (status ok/warning). Re-checks the reg no first. */
export async function importRow(row: CheckedRow, opts: ImportOptions): Promise<ImportResult> {
  const d = row.data;
  try {
    let registrationNo = d.registrationNo.trim();
    if (registrationNo) {
      const exists = await prisma.student.findUnique({ where: { registrationNo }, select: { id: true } });
      if (exists) return { line: row.line, status: "skipped", message: `Registration no ${registrationNo} already exists`, name: row.name };
    } else {
      registrationNo = await getNextSequenceValue("student");
    }

    let rollNo = d.rollNo.trim() || null;
    if (!rollNo && row.classId) {
      const count = await prisma.student.count({ where: { classId: row.classId, academicYearId: opts.academicYear.id } });
      rollNo = String(count + 1).padStart(3, "0");
    }

    const guardianName = (d.guardianName || d.fatherName).trim();
    const relation = RELATIONS.find((r) => r === d.guardianRelation.trim().toUpperCase()) ?? (d.guardianName.trim() ? "GUARDIAN" : "FATHER");
    const phone = cleanPhone(d.guardianPhone);
    const whatsapp = cleanPhone(d.guardianWhatsapp) || phone || null;
    const guardianCnic = d.guardianCnic.trim() ? cleanCnic(d.guardianCnic) : null;
    const monthlyFee = money(d.monthlyFee);
    const sessionFee = money(d.sessionFee);
    const previousBalance = money(d.previousBalance);
    const admissionDate = parseDate(d.admissionDate) ?? new Date();
    const email = await uniqueEmail(d.firstName, d.lastName);
    const voucherNos = opts.createVouchers
      ? {
          monthly: row.feePlan === "MONTHLY" && monthlyFee > 0 ? await getNextSequenceValue("VOUCHER") : null,
          opening: previousBalance > 0 ? await getNextSequenceValue("VOUCHER") : null,
        }
      : { monthly: null, opening: previousBalance > 0 ? await getNextSequenceValue("VOUCHER") : null };

    const student = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const s = await tx.student.create({
        data: {
          registrationNo,
          firstName: d.firstName.trim(),
          lastName: d.lastName.trim(),
          fatherName: d.fatherName.trim(),
          dateOfBirth: parseDate(d.dateOfBirth),
          gender: GENDERS[d.gender.trim().toLowerCase()] ?? null,
          cnic: d.cnic.trim() ? cleanCnic(d.cnic) : null,
          religion: RELIGIONS[d.religion.trim().toLowerCase()] ?? "ISLAM",
          bloodGroup: BLOOD[d.bloodGroup.trim().toLowerCase().replace(/\s/g, "")] ?? null,
          address: d.address.trim(),
          city: d.city.trim() || "Karak",
          phone: cleanPhone(d.studentPhone) || null,
          email,
          classId: row.classId,
          sectionId: row.sectionId,
          rollNo,
          academicYearId: opts.academicYear.id,
          admissionDate,
          previousSchool: d.previousSchool.trim() || null,
          guardianName,
          guardianRelation: relation,
          guardianCnic,
          guardianPhone: phone,
          guardianWhatsapp: whatsapp,
          monthlyFee,
          feePlan: row.feePlan,
          sessionFee,
          openingBalance: previousBalance,
          remarks: d.remarks.trim() || "Imported from Excel",
          status: "ACTIVE",
          createdById: opts.createdById,
        },
        select: { id: true },
      });

      // Family: by guardian CNIC (links siblings); otherwise a new family record
      if (guardianCnic && cnicDigits(guardianCnic).length === 13) {
        await linkFamilyByCnic(tx, s.id);
      } else if (guardianName) {
        const parent = await tx.parent.create({
          data: { name: guardianName, cnic: guardianCnic, phone, whatsapp, city: d.city.trim() || null, address: d.address.trim() || null },
          select: { id: true },
        });
        await tx.student.update({ where: { id: s.id }, data: { parentId: parent.id } });
      }

      // Opening balance (previous dues): always recorded
      if (voucherNos.opening) {
        await tx.feeVoucher.create({
          data: {
            voucherNo: voucherNos.opening,
            studentId: s.id,
            month: 0,
            year: 0,
            dueDate: admissionDate,
            subtotal: previousBalance,
            totalAmount: previousBalance,
            balanceDue: previousBalance,
            status: FeeStatus.UNPAID,
            isOpeningBalance: true,
            remarks: "Opening balance (imported from Excel)",
            createdById: opts.createdById,
            feeItems: { create: [{ feeType: FeeType.OTHER, description: "Opening Balance (Previous Dues)", amount: previousBalance }] },
          },
        });
      }

      // This month's tuition voucher (monthly plan)
      if (voucherNos.monthly) {
        const now = new Date();
        const month = now.getMonth() + 1;
        const year = now.getFullYear();
        await tx.feeVoucher.create({
          data: {
            voucherNo: voucherNos.monthly,
            studentId: s.id,
            month,
            year,
            dueDate: new Date(year, now.getMonth(), 10),
            subtotal: monthlyFee,
            totalAmount: monthlyFee,
            balanceDue: monthlyFee,
            status: FeeStatus.UNPAID,
            remarks: "Monthly fee voucher (created on import)",
            createdById: opts.createdById,
            feeItems: { create: [{ feeType: FeeType.MONTHLY_FEE, description: `Monthly Tuition Fee - ${month}/${year}`, amount: monthlyFee }] },
          },
        });
      }

      // Session fee voucher (session plan)
      if (opts.createVouchers && row.feePlan === "SESSION" && sessionFee > 0) {
        await createSessionFeeVoucher({ studentId: s.id, academicYear: opts.academicYear, createdById: opts.createdById, tx });
      }
      return s;
    });

    return { line: row.line, status: "created", message: "Added", studentId: student.id, registrationNo, name: row.name };
  } catch (e) {
    console.error(`Import row ${row.line} failed:`, e);
    return { line: row.line, status: "failed", message: (e as Error).message?.split("\n").pop() || "Could not save", name: row.name };
  }
}
