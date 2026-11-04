import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, requireModulePermission } from "@/lib/session";
import { hashPassword } from "better-auth/crypto";

export const dynamic = "force-dynamic";

// GET /api/companies - list all contractor companies
export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status");
    const includeArchived = searchParams.get("includeArchived") === "true";
    const archivedOnly = searchParams.get("archivedOnly") === "true";

    // If contractor, only return their own company
    const where: any = {};
    if (archivedOnly) {
      where.isArchived = true;
    } else if (!includeArchived) {
      where.isArchived = false;
    }

    if (user.role === "CONTRACTOR" && user.companyId) {
      where.id = user.companyId;
    } else if (user.role === "CONTRACTOR") {
      where.OR = [
        { email: user.email },
        { users: { some: { id: user.id } } },
      ];
    } else {
      if (status && status !== "ALL") {
        where.status = status;
      }
      if (search.trim()) {
        where.AND = [
          ...(where.AND || []),
          {
            OR: [
              { name: { contains: search } },
              { code: { contains: search } },
              { regNumber: { contains: search } },
              { email: { contains: search } },
              { users: { some: { OR: [{ name: { contains: search } }, { email: { contains: search } }] } } },
            ],
          },
        ];
      }
    }

    let companies = await db.company.findMany({
      where,
      include: {
        _count: {
          select: { projects: true, users: true },
        },
        projects: {
          select: { id: true, code: true, title: true, status: true, contractValue: true },
        },
        users: {
          select: { id: true, name: true, email: true, role: true, phone: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    // Seed default companies if completely empty
    if (companies.length === 0 && (!search && (!status || status === "ALL"))) {
      const defaultCompanies = [
        {
          name: "HydroTech Engineering Pvt Ltd",
          code: "HYDRO-TECH-01",
          regNumber: "JK-REG-2024-8841",
          email: "contact@hydrotech.in",
          phone: "+91 94190 12345",
          address: "Industrial Complex, Phase II, Srinagar, J&K",
          status: "ACTIVE",
        },
        {
          name: "Chenab Infra & Hydel Power Ltd",
          code: "CHENAB-INFRA-02",
          regNumber: "JK-REG-2023-5512",
          email: "projects@chenabinfra.com",
          phone: "+91 94191 55678",
          address: "Bahu Plaza, Rail Head Complex, Jammu, J&K",
          status: "ACTIVE",
        },
        {
          name: "Piramal Electric & SITC Solutions",
          code: "PIRAMAL-SITC-03",
          regNumber: "JK-REG-2025-1029",
          email: "info@piramalsitc.in",
          phone: "+91 94192 98765",
          address: "Electronic Complex, Rangreth, Srinagar, J&K",
          status: "ACTIVE",
        },
      ];

      for (const comp of defaultCompanies) {
        await db.company.upsert({
          where: { code: comp.code },
          update: {},
          create: comp,
        });
      }

      companies = await db.company.findMany({
        where,
        include: {
          _count: {
            select: { projects: true, users: true },
          },
          projects: {
            select: { id: true, code: true, title: true, status: true, contractValue: true },
          },
          users: {
            select: { id: true, name: true, email: true, role: true, phone: true },
          },
        },
        orderBy: { createdAt: "desc" },
      });
    }

    return NextResponse.json(companies);
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to fetch companies" },
      { status: 500 }
    );
  }
}

// POST /api/companies - Create new contractor company (Admin or COMPANIES canAdd)
export async function POST(req: NextRequest) {
  try {
    const { user, forbidden } = await requireModulePermission(req, "COMPANIES", "canAdd");
    if (forbidden) return forbidden;

    const body = await req.json();
    const { name, code, regNumber, email, phone, address, status, repName, repEmail, repPhone, password } = body;

    if (!name?.trim()) {
      return NextResponse.json({ error: "Company name is required" }, { status: 400 });
    }

    const companyCode = (code || name.replace(/[^A-Za-z0-9]/g, "").slice(0, 10) + "-" + Date.now().toString().slice(-4)).toUpperCase();

    // Check code uniqueness
    const existing = await db.company.findUnique({ where: { code: companyCode } });
    if (existing) {
      return NextResponse.json({ error: "Company code already exists" }, { status: 400 });
    }

    const contractorLoginEmail = (repEmail || email)?.trim().toLowerCase();

    // Check if user email already exists before transaction
    if (contractorLoginEmail) {
      const existingUser = await db.user.findUnique({ where: { email: contractorLoginEmail } });
      if (existingUser && existingUser.companyId) {
        return NextResponse.json(
          { error: `An account with email '${contractorLoginEmail}' is already linked to another company.` },
          { status: 409 }
        );
      }
    }

    // Atomic 1 + N Provisioning: Create Company + Primary Contractor User Credential
    const result = await db.$transaction(async (tx) => {
      const company = await tx.company.create({
        data: {
          name: name.trim(),
          code: companyCode,
          regNumber: regNumber?.trim() || null,
          email: email?.trim() || null,
          phone: phone?.trim() || null,
          address: address?.trim() || null,
          status: status || "ACTIVE",
        },
      });

      let primaryUser = null;
      if (contractorLoginEmail) {
        const initialPassword = password?.trim() || "Contractor@" + Math.random().toString(36).slice(-6);
        const hashedPassword = await hashPassword(initialPassword);

        // Check if existing user (e.g. unlinked contractor) can be attached
        const existingUser = await tx.user.findUnique({ where: { email: contractorLoginEmail } });
        if (existingUser) {
          primaryUser = await tx.user.update({
            where: { id: existingUser.id },
            data: {
              companyId: company.id,
              role: "CONTRACTOR",
              userType: "EXTERNAL_CONTRACTOR",
              phone: repPhone?.trim() || phone?.trim() || existingUser.phone,
            },
          });
          // Update password
          await tx.account.upsert({
            where: { providerId_accountId: { providerId: "credential", accountId: existingUser.id } },
            create: {
              userId: existingUser.id,
              accountId: existingUser.id,
              providerId: "credential",
              password: hashedPassword,
            },
            update: { password: hashedPassword },
          });
        } else {
          primaryUser = await tx.user.create({
            data: {
              name: repName?.trim() || `${name.trim()} (Authorized Rep)`,
              email: contractorLoginEmail,
              role: "CONTRACTOR",
              userType: "EXTERNAL_CONTRACTOR",
              companyId: company.id,
              phone: repPhone?.trim() || phone?.trim() || null,
              designation: "Authorized Representative",
              department: "Contractor Consortium",
              isActive: true,
            },
          });

          await tx.account.create({
            data: {
              userId: primaryUser.id,
              accountId: primaryUser.id,
              providerId: "credential",
              password: hashedPassword,
            },
          });
        }
      }

      return { company, primaryUser };
    });

    return NextResponse.json(
      {
        ...result.company,
        primaryUser: result.primaryUser,
        message: result.primaryUser
          ? `Company registered and primary contractor access provisioned for ${result.primaryUser.email}`
          : "Company registered successfully.",
      },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to create company" },
      { status: 500 }
    );
  }
}
