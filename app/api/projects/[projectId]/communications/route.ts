import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const { projectId } = await params;
    const comms = await db.communication.findMany({
      where: { projectId },
      include: {
        sender: { select: { name: true, role: true, email: true } },
      },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json(comms);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch communications" }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const session = await auth.api.getSession({ headers: req.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { projectId } = await params;
    const body = await req.json();
    const { subject, message, recipientRole, attachments } = body;

    const comm = await db.communication.create({
      data: {
        projectId,
        senderId: session.user.id,
        subject,
        message,
        recipientRole: recipientRole || null,
        attachments: attachments || [],
      },
      include: {
        sender: { select: { name: true, role: true } },
      },
    });

    return NextResponse.json(comm, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to log communication" }, { status: 500 });
  }
}
