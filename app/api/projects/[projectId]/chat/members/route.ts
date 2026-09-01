import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const { projectId } = await params;

    const projectUsers = await db.projectUser.findMany({
      where: { projectId },
      include: {
        user: {
          select: { id: true, name: true, role: true, email: true },
        },
      },
    });

    const members = projectUsers.map((pu) => ({
      id: pu.user.id,
      name: pu.user.name,
      role: pu.user.role,
      email: pu.user.email,
    }));

    return NextResponse.json(members);
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to fetch project members" },
      { status: 500 }
    );
  }
}
