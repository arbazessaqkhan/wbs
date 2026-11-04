import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, requireModulePermission } from "@/lib/session";
import { hashPassword } from "better-auth/crypto";

export const dynamic = "force-dynamic";

// GET /api/employees - list internal JKSPDC employees
export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    // Contractors must not view internal JKSPDC employee directories
    if (user.role === "CONTRACTOR") {
      return NextResponse.json({ error: "Access denied." }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const role = searchParams.get("role");
    const department = searchParams.get("department");
    const includeArchived = searchParams.get("includeArchived") === "true";
    const archivedOnly = searchParams.get("archivedOnly") === "true";

    const where: any = {
      userType: "INTERNAL_EMPLOYEE",
    };

    if (archivedOnly) {
      where.isArchived = true;
    } else if (!includeArchived) {
      where.isArchived = false;
    }

    if (role && role !== "ALL") {
      where.role = role;
    }

    if (department && department !== "ALL") {
      where.department = department;
    }

    if (search.trim()) {
      where.AND = [
        ...(where.AND || []),
        {
          OR: [
            { name: { contains: search } },
            { email: { contains: search } },
            { employeeId: { contains: search } },
            { designation: { contains: search } },
          ],
        },
      ];
    }

    let employees = await db.user.findMany({
      where,
      include: {
        customRole: true,
        projectsAssigned: {
          include: {
            project: {
              select: { id: true, code: true, title: true, status: true },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    // Seed default JKSPDC employees if empty
    if (employees.length === 0 && !search && (!role || role === "ALL")) {
      const defaultEmployees = [
        {
          name: "Er. Ramesh Kumar",
          email: "nodal.officer@jkspdc.in",
          role: "NODAL_OFFICER",
          userType: "INTERNAL_EMPLOYEE",
          employeeId: "JKSPDC-EMP-0101",
          designation: "Superintending Engineer (Nodal Officer)",
          department: "Civil & Hydro Projects",
          phone: "+91 94191 10001",
        },
        {
          name: "Er. Altaf Hussain",
          email: "site.eng@jkspdc.in",
          role: "SITE_ENGINEER",
          userType: "INTERNAL_EMPLOYEE",
          employeeId: "JKSPDC-EMP-0205",
          designation: "Executive Engineer (Site Engineer)",
          department: "Site Execution & Quality",
          phone: "+91 94191 20002",
        },
        {
          name: "Er. Farooq Ahmad Mir",
          email: "farooq.mir@jkspdc.in",
          role: "SITE_ENGINEER",
          userType: "INTERNAL_EMPLOYEE",
          employeeId: "JKSPDC-EMP-0208",
          designation: "Assistant Executive Engineer (AEE)",
          department: "Electrical & SITC Wing",
          phone: "+91 94191 20008",
        },
        {
          name: "Sunil Sharma",
          email: "finance@jkspdc.in",
          role: "FINANCE_OFFICER",
          userType: "INTERNAL_EMPLOYEE",
          employeeId: "JKSPDC-EMP-0301",
          designation: "Chief Accounts Officer (CAO)",
          department: "Finance & Accounts Wing",
          phone: "+91 94191 30003",
        },
        {
          name: "Dr. Vikramaditya Singh",
          email: "md@jkspdc.in",
          role: "MANAGEMENT",
          userType: "INTERNAL_EMPLOYEE",
          employeeId: "JKSPDC-EMP-0001",
          designation: "Managing Director (MD)",
          department: "Executive Management",
          phone: "+91 94191 00001",
        },
      ];

      for (const emp of defaultEmployees) {
        await db.user.upsert({
          where: { email: emp.email },
          update: {
            userType: emp.userType,
            employeeId: emp.employeeId,
            designation: emp.designation,
            department: emp.department,
            phone: emp.phone,
          },
          create: emp,
        });
      }

      employees = await db.user.findMany({
        where,
        include: {
          customRole: true,
          projectsAssigned: {
            include: {
              project: {
                select: { id: true, code: true, title: true, status: true },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      });
    }

    return NextResponse.json(employees);
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to fetch employees" },
      { status: 500 }
    );
  }
}

// POST /api/employees - create new internal JKSPDC employee
export async function POST(req: NextRequest) {
  try {
    const { user, forbidden } = await requireModulePermission(req, "EMPLOYEES", "canAdd");
    if (forbidden) return forbidden;

    const body = await req.json();
    const { name, email, password, employeeId, designation, department, phone, role, customRoleId } = body;

    if (!name?.trim() || !email?.trim()) {
      return NextResponse.json({ error: "Name and email are required" }, { status: 400 });
    }

    const existing = await db.user.findUnique({ where: { email: email.trim().toLowerCase() } });
    if (existing) {
      return NextResponse.json({ error: "An account with this email already exists" }, { status: 400 });
    }

    const empId = employeeId?.trim() || `EMP-${Date.now().toString().slice(-5)}`;

    const newEmployee = await db.user.create({
      data: {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        userType: "INTERNAL_EMPLOYEE",
        employeeId: empId,
        designation: designation?.trim() || "Officer",
        department: department?.trim() || "Operations",
        phone: phone?.trim() || null,
        role: role || "SITE_ENGINEER",
        customRoleId: customRoleId || null,
        isActive: true,
      },
      include: {
        customRole: true,
      },
    });

    // Provision credential Account if password provided (or default secure fallback)
    const initialPassword = password?.trim() || "Jkspdc@" + Math.random().toString(36).slice(-6);
    if (initialPassword.length >= 6) {
      const hashedPassword = await hashPassword(initialPassword);
      await db.account.create({
        data: {
          userId: newEmployee.id,
          accountId: newEmployee.id,
          providerId: "credential",
          password: hashedPassword,
        },
      });
    }

    return NextResponse.json(newEmployee, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to create employee" },
      { status: 500 }
    );
  }
}
