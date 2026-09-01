import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    const { projectId } = await params;
    const currentUserId = user?.id || "";

    const messages = await db.chatMessage.findMany({
      where: {
        projectId,
        OR: [
          // Broadcast messages (no tag)
          { taggedUserId: null },
          // Messages tagged to the current user
          { taggedUserId: currentUserId },
          // Messages sent by the current user (even private ones)
          { senderId: currentUserId },
        ],
      },
      orderBy: { createdAt: "asc" },
      take: 100,
    });

    return NextResponse.json(messages);
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to fetch messages" },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const { projectId } = await params;
    const body = await req.json();
    const { content, taggedUserId, taggedName } = body;

    if (!content?.trim()) {
      return NextResponse.json({ error: "Message content is required" }, { status: 400 });
    }

    const message = await db.chatMessage.create({
      data: {
        projectId,
        senderId: user.id,
        senderName: user.name,
        senderRole: user.role,
        content: content.trim(),
        taggedUserId: taggedUserId || null,
        taggedName: taggedName || null,
      },
    });

    return NextResponse.json(message, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to send message" },
      { status: 500 }
    );
  }
}
