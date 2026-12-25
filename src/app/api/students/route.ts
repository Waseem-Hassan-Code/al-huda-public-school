import { requestBrand } from "@/lib/web-brand-server";
const emailDomain = async () => studentEmailDomain((await requestBrand()).code);
import { studentEmailDomain } from "@/lib/web-brand";
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, Permission } from "@/lib/permissions";
import { getNextSequenceValue } from "@/lib/sequences";
import { logCreate, logTransaction } from "@/lib/transaction-log";
import { notifyStudentRegistered } from "@/lib/notifications";
import { FeeStatus, FeeType } from "@prisma/client";
import { upsertStudentInFirebase } from "@/lib/firebase";
import { createSessionFeeVoucher } from "@/lib/session-fee";

// A student profile counts as incomplete when any of these is missing
const INCOMPLETE_CONDITIONS = [
  { dateOfBirth: null },
  { gender: null },
  { classId: null },
  { sectionId: null },
  { lastName: "" },
  { address: "" },
  { guardianName: "" },
  { guardianPhone: "" },
];

// Blood group mapping from display format to enum format
const bloodGroupMap: Record<string, string> = {
  "A+": "A_POSITIVE",
  "A-": "A_NEGATIVE",
  "B+": "B_POSITIVE",
  "B-": "B_NEGATIVE",
  "O+": "O_POSITIVE",
  "O-": "O_NEGATIVE",
  "AB+": "AB_POSITIVE",
  "AB-": "AB_NEGATIVE",
  A_POSITIVE: "A_POSITIVE",
  A_NEGATIVE: "A_NEGATIVE",
  B_POSITIVE: "B_POSITIVE",
  B_NEGATIVE: "B_NEGATIVE",
  O_POSITIVE: "O_POSITIVE",
  O_NEGATIVE: "O_NEGATIVE",
  AB_POSITIVE: "AB_POSITIVE",
  AB_NEGATIVE: "AB_NEGATIVE",
};

// Convert blood group to enum format
const convertBloodGroup = (value: string | null | undefined): string | null => {
  if (!value) return null;
  const mapped = bloodGroupMap[value.toUpperCase()];
  return mapped || null;
};

// GET - List students with pagination and filtering
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!hasPermission(session.user.role, Permission.VIEW_STUDENTS)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const searchParams = request.nextUrl.searchParams;
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const search = searchParams.get("search") || "";
    const classId = searchParams.get("classId");
    const sectionId = searchParams.get("sectionId");
    const status = searchParams.get("status");
    const academicYearId = searchParams.get("academicYearId");
    const incompleteOnly = searchParams.get("incomplete") === "1";
    const sortBy = searchParams.get("sortBy") || "createdAt";
    const sortOrder = searchParams.get("sortOrder") || "desc";

    const skip = (page - 1) * limit;

    // Build where clause
    const where: any = { AND: [] as any[] };

    if (search) {
      where.AND.push({
        OR: [
          { firstName: { contains: search, mode: "insensitive" } },
          { lastName: { contains: search, mode: "insensitive" } },
          { registrationNo: { contains: search, mode: "insensitive" } },
          { rollNo: { contains: search, mode: "insensitive" } },
          { guardianName: { contains: search, mode: "insensitive" } },
          { guardianPhone: { contains: search, mode: "insensitive" } },
          { email: { contains: search, mode: "insensitive" } },
          { cnic: { contains: search, mode: "insensitive" } },
        ],
      });
    }

    // Students enrolled in a session: currently in it, or moved out of it at year end
    if (academicYearId) {
      where.AND.push({
        OR: [
          { academicYearId },
          { promotionHistory: { some: { fromAcademicYearId: academicYearId } } },
        ],
      });
    }

    // Profiles missing key details (admission fields are optional)
    if (incompleteOnly) {
      where.AND.push({ OR: INCOMPLETE_CONDITIONS });
    }

    if (classId) {
      where.classId = classId;
    }

    if (sectionId) {
      where.sectionId = sectionId;
    }

    if (status === "ARCHIVED") {
      // Archived = deactivated (status INACTIVE)
      where.status = "INACTIVE";
    } else if (status) {
      where.status = status;
    } else if (searchParams.get("includeArchived") !== "1") {
      // Archived students are hidden unless asked for
      where.status = { not: "INACTIVE" };
    }

    // Get students with pagination
    const [students, total] = await Promise.all([
      prisma.student.findMany({
        where,
        include: {
          class: true,
          section: true,
          academicYear: true,
          feeVouchers: {
            where: {
              status: { in: ["UNPAID", "PARTIAL", "OVERDUE"] },
            },
            select: {
              month: true,
              year: true,
              balanceDue: true,
              status: true,
              dueDate: true,
              isOpeningBalance: true,
            },
          },
        },
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
      }),
      prisma.student.count({ where }),
    ]);

    return NextResponse.json({
      data: students,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Students GET Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch students" },
      { status: 500 }
    );
  }
}

// POST - Create new student (admission)
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userRole = session.user.role as string;
    if (!hasPermission(userRole, Permission.CREATE_STUDENT)) {
      console.log("Permission denied for role:", userRole);
      return NextResponse.json(
        {
          error: `Forbidden - Role: ${userRole} does not have CREATE_STUDENT permission`,
        },
        { status: 403 }
      );
    }

    const body = await request.json();
    const {
      // Student info
      registrationNo: userRegistrationNo,
      firstName,
      lastName,
      dateOfBirth,
      gender,
      cnic,
      religion,
      nationality,
      bloodGroup,
      address,
      city,
      phone,
      email,
      photo,
      // Academic info
      classId,
      sectionId,
      admissionDate,
      previousSchool,
      previousClass,
      // Guardian info
      guardian,
      // Family linking (optional — if provided, skip auto-create)
      parentId: suppliedParentId,
      // Students chosen on the form as brothers/sisters (linked by hand, e.g. no CNIC)
      siblingStudentIds,
      // Fee info
      monthlyFee: rawMonthlyFee,
      // "MONTHLY" (default) or "SESSION": one agreed fee for the whole session
      feePlan: rawFeePlan,
      sessionFee: rawSessionFee,
      fees,
      previousBalance: rawPreviousBalance,
      // Charge the admission month's tuition too (default: no, it starts next month)
      chargeFirstMonth,
      // Admission draft to remove once the student is created
      draftId,
      // Session to admit into (defaults to the active session)
      academicYearId: requestedAcademicYearId,
    } = body;

    // Only the student's first name is required; everything else is optional.
    if (!firstName || !String(firstName).trim()) {
      return NextResponse.json(
        { error: "Student first name is required" },
        { status: 400 }
      );
    }
    const guardianFullName = guardian
      ? `${(guardian.firstName || "").trim()} ${(guardian.lastName || "").trim()}`.trim()
      : "";

    const previousBalance = parseFloat(rawPreviousBalance || "0") || 0;
    const feePlan = rawFeePlan === "SESSION" ? "SESSION" : "MONTHLY";
    const sessionFee = Math.max(0, parseFloat(rawSessionFee || "0") || 0);
    const enteredMonthlyFee = Math.max(0, parseFloat(rawMonthlyFee || "0") || 0);
    // Session-plan students don't get monthly tuition on their vouchers
    const monthlyFee = feePlan === "SESSION" ? 0 : enteredMonthlyFee;

    // Session to admit into: the one chosen on the form, or the active session
    const currentAcademicYear = requestedAcademicYearId
      ? await prisma.academicYear.findFirst({
          where: { id: String(requestedAcademicYearId), isActive: true },
        })
      : await prisma.academicYear.findFirst({
          where: { isCurrent: true },
        });

    if (!currentAcademicYear) {
      return NextResponse.json(
        {
          error: requestedAcademicYearId
            ? "The selected session doesn't exist or is closed."
            : "No active academic session found. Set one up on the Academic Sessions page first.",
        },
        { status: 400 }
      );
    }

    // Use user-provided registration number or generate one automatically
    let registrationNo = userRegistrationNo?.trim();
    if (!registrationNo) {
      registrationNo = await getNextSequenceValue("student");
    } else {
      // Check if registration number already exists
      const existingStudent = await prisma.student.findUnique({
        where: { registrationNo },
      });
      if (existingStudent) {
        return NextResponse.json(
          { error: "Registration number already exists" },
          { status: 400 }
        );
      }
    }

    // Generate roll number based on class
    let rollNo: string | null = null;
    if (classId) {
      const existingCount = await prisma.student.count({
        where: { classId, academicYearId: currentAcademicYear.id },
      });
      rollNo = String(existingCount + 1).padStart(3, "0");
    }

    // ── Resolve / create Parent record for family linking ──────────────────
    // Priority: 1) suppliedParentId from form  2) CNIC lookup  3) create new
    let resolvedParentId: string | null = suppliedParentId ?? null;

    if (!resolvedParentId && guardian) {
      const guardianName = `${(guardian.firstName || "").trim()} ${(guardian.lastName || "").trim()}`.trim();
      const guardianCnicVal = guardian.cnic?.trim() || null;

      if (guardianCnicVal) {
        // Try to find an existing parent with the same CNIC
        const existingParent = await prisma.parent.findFirst({
          where: { cnic: { equals: guardianCnicVal, mode: "insensitive" } },
          select: { id: true },
        });
        if (existingParent) {
          resolvedParentId = existingParent.id;
        }
      }

      if (!resolvedParentId) {
        // Also check legacy: a student with this guardian CNIC might exist
        // whose parent was already auto-created
        if (guardianCnicVal) {
          const legacyStudent = await prisma.student.findFirst({
            where: {
              guardianCnic: { equals: guardianCnicVal, mode: "insensitive" },
              parentId: { not: null },
            },
            select: { parentId: true },
          });
          if (legacyStudent?.parentId) {
            resolvedParentId = legacyStudent.parentId;
          }
        }
      }

      if (!resolvedParentId && guardianName) {
        // Create a new parent record
        const newParent = await prisma.parent.create({
          data: {
            name: guardianName,
            cnic: guardianCnicVal,
            phone: guardian.phone?.trim() || "",
            whatsapp: guardian.whatsapp?.trim() || null,
            email: guardian.email?.trim().toLowerCase() || null,
            occupation: guardian.occupation?.trim() || null,
            address: guardian.address?.trim() || null,
            city: guardian.city?.trim() || null,
          },
        });
        resolvedParentId = newParent.id;
      }
    }

    // ── Family linked by hand on the form: put those students in this family ──
    const manualSiblings: string[] = Array.isArray(siblingStudentIds) ? siblingStudentIds.map(String).slice(0, 20) : [];
    if (manualSiblings.length > 0) {
      if (!resolvedParentId) {
        // No guardian entered: use the first sibling's guardian details for the family
        const sib = await prisma.student.findFirst({
          where: { id: { in: manualSiblings } },
          select: { parentId: true, guardianName: true, guardianCnic: true, guardianPhone: true, guardianWhatsapp: true, city: true, address: true },
        });
        if (sib?.parentId) resolvedParentId = sib.parentId;
        else if (sib) {
          const p = await prisma.parent.create({
            data: {
              name: sib.guardianName || "Guardian",
              cnic: sib.guardianCnic,
              phone: sib.guardianPhone || "",
              whatsapp: sib.guardianWhatsapp,
              city: sib.city,
              address: sib.address,
            },
          });
          resolvedParentId = p.id;
        }
      }
      if (resolvedParentId) {
        await prisma.student.updateMany({
          where: { id: { in: manualSiblings }, parentId: null },
          data: { parentId: resolvedParentId },
        });
      }
    }

    // ── Generate Unique Student Email ─────────────────────────────────────────
    const safeFirstName = (firstName || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const safeLastName = (lastName || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const emailBase = [safeFirstName, safeLastName].filter(Boolean).join(".") || "student";
    let generatedEmail = `${emailBase}@${await emailDomain()}`;
    let emailCounter = 1;

    while (true) {
      const existingEmail = await prisma.student.findFirst({
        where: { email: generatedEmail },
        select: { id: true },
      });
      if (!existingEmail) break;
      generatedEmail = `${emailBase}${emailCounter}@${await emailDomain()}`;
      emailCounter++;
    }

    // Create student in transaction
    const result = await prisma.$transaction(async (tx: any) => {
      // Create student with guardian info embedded
      const student = await tx.student.create({
        data: {
          registrationNo,
          firstName: String(firstName).trim(),
          lastName: (lastName || "").trim(),
          fatherName:
            guardian?.relationship === "FATHER" && guardianFullName
              ? guardianFullName
              : guardian?.firstName?.trim() || "", // Use guardian name as fallback
          dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
          gender: gender || null,
          cnic: cnic || null,
          religion: religion ? religion.toUpperCase() : "ISLAM",
          nationality: nationality || "Pakistani",
          bloodGroup: convertBloodGroup(bloodGroup),
          address: address || "",
          city: city || "Karachi",
          phone: phone || null,
          email: generatedEmail,
          photo: photo || null,
          classId: classId || null,
          sectionId: sectionId || null,
          rollNo,
          academicYearId: currentAcademicYear.id,
          admissionDate: new Date(admissionDate || new Date()),
          previousSchool: previousSchool || null,
          previousClass: previousClass || null,
          // Guardian info - stored directly on student
          guardianName: guardianFullName,
          guardianRelation: guardian?.relationship || "FATHER",
          guardianCnic: guardian?.cnic || null,
          guardianPhone: guardian?.phone || "",
          guardianWhatsapp: guardian?.whatsapp || guardian?.phone || null,
          guardianEmail: guardian?.email || null,
          guardianOccupation: guardian?.occupation || null,
          guardianAddress: guardian?.address || null,
          monthlyFee: enteredMonthlyFee,
          feePlan,
          sessionFee,
          openingBalance: previousBalance,
          parentId: resolvedParentId,
          status: "ACTIVE",
          createdById: session.user.id,
        },
        include: {
          class: true,
          section: true,
          academicYear: true,
        },
      });

      // Generate admission fee voucher if there are fees
      // Note: The admission page already filters selected fees, so we use fees directly
      let admissionVoucher = null;
      const selectedFees = fees || [];
      const firstMonthTuition = chargeFirstMonth === true ? monthlyFee : 0;
      const hasAdmissionFees = selectedFees.length > 0 || firstMonthTuition > 0;

      if (hasAdmissionFees) {
        const currentDate = new Date();
        const currentMonth = currentDate.getMonth() + 1;
        const currentYear = currentDate.getFullYear();
        const dueDate = new Date(
          currentYear,
          currentDate.getMonth(),
          currentDate.getDate() + 15
        ); // Due in 15 days

        // Calculate totals
        const additionalFeesTotal = selectedFees.reduce(
          (sum: number, f: any) => sum + (f.amount - (f.discount || 0)),
          0
        );
        const subtotal = (firstMonthTuition || 0) + additionalFeesTotal;

        // Generate voucher number
        const voucherNo = await getNextSequenceValue("VOUCHER");

        // Create fee voucher with items
        const feeItems = [];

        // Add monthly fee as first item if > 0
        if (firstMonthTuition > 0) {
          feeItems.push({
            feeType: FeeType.MONTHLY_FEE,
            description: `Monthly Tuition Fee - ${currentMonth}/${currentYear}`,
            amount: firstMonthTuition,
          });
        }

        // Add selected additional fees with their proper fee types
        for (const fee of selectedFees) {
          const netAmount = fee.amount - (fee.discount || 0);
          if (netAmount > 0) {
            // Use the fee type from the fee structure, fallback to ADMISSION_FEE
            const feeTypeValue =
              fee.feeType && FeeType[fee.feeType as keyof typeof FeeType]
                ? FeeType[fee.feeType as keyof typeof FeeType]
                : FeeType.ADMISSION_FEE;

            feeItems.push({
              feeType: feeTypeValue,
              description:
                fee.name +
                (fee.discountReason
                  ? ` (Discount: ${fee.discountReason})`
                  : ""),
              amount: netAmount,
            });
          }
        }

        admissionVoucher = await tx.feeVoucher.create({
          data: {
            voucherNo,
            studentId: student.id,
            month: currentMonth,
            year: currentYear,
            dueDate,
            subtotal,
            totalAmount: subtotal,
            balanceDue: subtotal,
            paidAmount: 0,
            status: FeeStatus.UNPAID,
            remarks:
              "Admission Fee Voucher - Auto-generated on student registration",
            createdById: session.user.id,
            feeItems: {
              create: feeItems,
            },
          },
        });
      }

      // Create opening balance voucher if the student has prior debt.
      // Uses month=0, year=0 as a sentinel so it always sorts OLDEST in FIFO
      // and isOpeningBalance=true to flag it as a migration entry.
      let openingBalanceVoucher = null;
      if (previousBalance > 0) {
        const openingVoucherNo = await getNextSequenceValue("VOUCHER");
        openingBalanceVoucher = await tx.feeVoucher.create({
          data: {
            voucherNo: openingVoucherNo,
            studentId: student.id,
            month: 0,
            year: 0,
            dueDate: new Date(admissionDate || new Date()),
            subtotal: previousBalance,
            totalAmount: previousBalance,
            balanceDue: previousBalance,
            paidAmount: 0,
            status: FeeStatus.UNPAID,
            isOpeningBalance: true,
            remarks: "Opening balance — pre-migration outstanding dues",
            createdById: session.user.id,
            feeItems: {
              create: [
                {
                  feeType: FeeType.OTHER,
                  description: "Opening Balance (Previous Dues)",
                  amount: previousBalance,
                },
              ],
            },
          },
        });
      }

      // Per-session plan: create this session's fee voucher right away
      let sessionFeeVoucher = null;
      if (feePlan === "SESSION" && sessionFee > 0) {
        sessionFeeVoucher = await createSessionFeeVoucher({
          studentId: student.id,
          academicYear: currentAcademicYear,
          createdById: session.user.id,
          tx,
        });
      }

      return { student, admissionVoucher, openingBalanceVoucher, sessionFeeVoucher };
    });

    // Log the student creation
    await logCreate(
      "STUDENT",
      result.student.id,
      { registrationNo, firstName, lastName, monthlyFee },
      session.user.id
    );

    // Log the admission voucher creation
    if (result.admissionVoucher) {
      await logTransaction({
        action: "FEE_GENERATED",
        entityType: "FEE",
        entityId: result.admissionVoucher.id,
        userId: session.user.id,
        details: {
          voucherNo: result.admissionVoucher.voucherNo,
          studentId: result.student.id,
          studentName: `${firstName} ${lastName}`,
          registrationNo,
          type: "ADMISSION",
          totalAmount: result.admissionVoucher.totalAmount,
        },
      });
    }

    // Log the opening balance voucher if created
    if (result.openingBalanceVoucher) {
      await logTransaction({
        action: "FEE_GENERATED",
        entityType: "FEE",
        entityId: result.openingBalanceVoucher.id,
        userId: session.user.id,
        details: {
          voucherNo: result.openingBalanceVoucher.voucherNo,
          studentId: result.student.id,
          studentName: `${firstName} ${lastName}`,
          registrationNo,
          type: "OPENING_BALANCE",
          totalAmount: result.openingBalanceVoucher.totalAmount,
        },
      });
    }

    // The admission is complete, so its saved draft is no longer needed
    if (draftId) {
      await prisma.admissionDraft
        .deleteMany({ where: { id: String(draftId) } })
        .catch((err: unknown) => console.error("Failed to delete admission draft:", err));
    }

    // Sync student to Firebase students collection (fire-and-forget)
    upsertStudentInFirebase(result.student).catch((err) =>
      console.error("Firebase student upsert failed (non-critical):", err)
    );

    // Send notification for new student registration
    try {
      // Get class and section names
      const classInfo = classId
        ? await prisma.class.findUnique({
            where: { id: classId },
            select: { name: true },
          })
        : null;
      const sectionInfo = sectionId
        ? await prisma.section.findUnique({
            where: { id: sectionId },
            select: { name: true },
          })
        : null;

      await notifyStudentRegistered(
        `${firstName} ${lastName}`,
        registrationNo,
        classInfo?.name || "Unknown Class",
        sectionInfo?.name,
        session.user.id
      );
    } catch (notifyError) {
      // Don't fail the request if notification fails
      console.error("Failed to send registration notification:", notifyError);
    }

    return NextResponse.json(
      {
        ...result.student,
        studentId: result.student.registrationNo, // For backward compatibility
        admissionVoucher: result.admissionVoucher,
        sessionFeeVoucherId: result.sessionFeeVoucher?.voucherId ?? null,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Students POST Error:", error);
    return NextResponse.json(
      {
        error: "Failed to create student",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
