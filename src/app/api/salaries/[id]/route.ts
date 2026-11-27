import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, Permission } from "@/lib/permissions";

// GET - One salary record with the teacher's details (for the salary slip)
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(session.user.role, Permission.MANAGE_TEACHER_SALARY)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  const salary = await prisma.teacherSalary.findUnique({
    where: { id },
    include: {
      teacher: {
        select: {
          id: true,
          employeeId: true,
          firstName: true,
          lastName: true,
          fatherName: true,
          cnic: true,
          phone: true,
          designation: true,
          qualification: true,
          joiningDate: true,
          bankName: true,
          bankAccountNo: true,
          bankBranch: true,
        },
      },
      createdBy: { select: { name: true } },
    },
  });
  if (!salary) return NextResponse.json({ error: "Salary record not found" }, { status: 404 });
  return NextResponse.json(salary);
}
