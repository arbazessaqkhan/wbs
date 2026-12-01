import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

// GET /api/works/unlinked-projects - List existing Projects where workId is NULL
export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const isAuthorized = user.role === "ADMIN" || user.role === "NODAL_OFFICER" || user.role === "MANAGEMENT";
    if (!isAuthorized) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search")?.trim() || "";

    const where: any = {
      workId: null,
      isArchived: false,
    };

    if (search) {
      where.OR = [
        { title: { contains: search } },
        { code: { contains: search } },
        { loaNumber: { contains: search } },
        { contractorName: { contains: search } },
      ];
    }

    const unlinkedProjects = await db.project.findMany({
      where,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        code: true,
        title: true,
        loaNumber: true,
        loaDate: true,
        contractorName: true,
        contractValue: true,
        status: true,
        workType: true,
        companyId: true,
        company: {
          select: { id: true, name: true, code: true },
        },
      },
    });

    return NextResponse.json(unlinkedProjects);
  } catch (err: any) {
    console.error("GET unlinked projects error:", err);
    return NextResponse.json({ error: err.message || "Failed to fetch unlinked projects" }, { status: 500 });
  }
}

