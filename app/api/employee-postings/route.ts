import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

// GET /api/employee-postings - get postings with filters
export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");
    const orgUnitId = searchParams.get("orgUnitId");
    const isCurrent = searchParams.get("isCurrent");

    const where: any = {};
    if (userId) where.userId = userId;
    if (orgUnitId) where.orgUnitId = orgUnitId;
    if (isCurrent === "true") where.isCurrent = true;
    if (isCurrent === "false") where.isCurrent = false;

    const postings = await db.employeePosting.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            employeeId: true,
            designation: true,
            department: true,
            role: true,
            phone: true,
          },
        },
        orgUnit: {
          select: {
            id: true,
            name: true,
            code: true,
            type: true,
            discipline: true,
          },
        },
      },
      orderBy: [{ isCurrent: "desc" }, { startDate: "desc" }],
    });

    return NextResponse.json(postings);
  } catch (error: any) {
    console.error("GET /api/employee-postings error:", error);
    return NextResponse.json({ error: error.message || "Failed to load postings" }, { status: 500 });
  }
}

// POST /api/employee-postings - create a posting or transfer
export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Only Admin can manage official employee postings" }, { status: 403 });
    }

    const body = await req.json();
    const {
      userId,
      orgUnitId,
      designation,
      postingOrderNo,
      postingOrderDate,
      startDate,
      remarks,
      isCurrent = true,
    } = body;

    if (!userId || !orgUnitId) {
      return NextResponse.json({ error: "Employee and Organizational Unit are required." }, { status: 400 });
    }

    const targetUser = await db.user.findUnique({ where: { id: userId } });
    if (!targetUser) {
      return NextResponse.json({ error: "Target employee not found." }, { status: 404 });
    }

    const orgUnit = await db.organizationUnit.findUnique({ where: { id: orgUnitId } });
    if (!orgUnit) {
      return NextResponse.json({ error: "Organizational unit not found." }, { status: 404 });
    }

    // If marked as current posting, retire previous active postings for this user
    if (isCurrent) {
      await db.employeePosting.updateMany({
        where: { userId, isCurrent: true },
        data: {
          isCurrent: false,
          endDate: new Date(),
        },
      });

      // Synchronize employee profile department and designation
      await db.user.update({
        where: { id: userId },
        data: {
          department: orgUnit.discipline || targetUser.department,
          designation: designation || targetUser.designation,
        },
      });
    }

    const posting = await db.employeePosting.create({
      data: {
        userId,
        orgUnitId,
        designation: designation || targetUser.designation || "Officer",
        postingOrderNo: postingOrderNo?.trim() || null,
        postingOrderDate: postingOrderDate ? new Date(postingOrderDate) : null,
        startDate: startDate ? new Date(startDate) : new Date(),
        isCurrent: Boolean(isCurrent),
        remarks: remarks?.trim() || null,
      },
      include: {
        user: true,
        orgUnit: true,
      },
    });

    return NextResponse.json(posting, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/employee-postings error:", error);
    return NextResponse.json({ error: error.message || "Failed to create employee posting" }, { status: 500 });
  }
}
