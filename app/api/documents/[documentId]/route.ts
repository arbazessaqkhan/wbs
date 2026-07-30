import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

// PATCH /api/documents/[documentId] - Lock, Unlock, Soft-Delete, Restore
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ documentId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const { documentId } = await params;
    const body = await req.json();
    const { action } = body;

    const document = await db.document.findUnique({
      where: { id: documentId },
      include: { uploadedBy: true },
    });

    if (!document) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    const isAdmin = user.role === "ADMIN";
    const isNodal = user.role === "NODAL_OFFICER" || isAdmin;
    const isContractor = user.role === "CONTRACTOR";

    const uploaderRole = document.uploadedBy?.role || (document.category === "LOA_DOCUMENT" ? "NODAL_OFFICER" : "CONTRACTOR");
    const canUserDelete = isAdmin || user.role === uploaderRole;

    if (action === "lock") {
      if (!isNodal) {
        return NextResponse.json({ error: "Only Nodal Officer can lock documents" }, { status: 403 });
      }
      const updated = await db.document.update({
        where: { id: documentId },
        data: { isLocked: true, lockedAt: new Date() } as any,
      });
      return NextResponse.json(updated);
    }

    if (action === "unlock") {
      if (!isNodal) {
        return NextResponse.json({ error: "Only Nodal Officer can unlock documents" }, { status: 403 });
      }
      const updated = await db.document.update({
        where: { id: documentId },
        data: { isLocked: false, lockedAt: null } as any,
      });
      return NextResponse.json(updated);
    }

    if (action === "soft-delete") {
      // RULE: Only uploader role (or Admin) can delete document!
      if (!canUserDelete) {
        return NextResponse.json(
          { error: "Only the role who uploaded this document (or Admin) has permission to delete it." },
          { status: 403 }
        );
      }

      // If file is locked by Nodal Officer and Contractor attempts to delete:
      // Hide on contractor side only, but preserve on Nodal Officer side!
      if (isContractor && document.isLocked) {
        const updated = await db.document.update({
          where: { id: documentId },
          data: { hiddenForContractor: true } as any,
        });
        return NextResponse.json({
          message: "Document removed from Contractor view (Locked by Nodal Officer)",
          document: updated,
        });
      }

      const updated = await db.document.update({
        where: { id: documentId },
        data: { isArchived: true, archivedAt: new Date() } as any,
      });
      return NextResponse.json(updated);
    }

    if (action === "restore") {
      const updated = await db.document.update({
        where: { id: documentId },
        data: { isArchived: false, archivedAt: null, hiddenForContractor: false } as any,
      });
      return NextResponse.json(updated);
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error: any) {
    console.error("Document Action Error:", error);
    return NextResponse.json({ error: error.message || "Failed to process document action" }, { status: 500 });
  }
}

// DELETE /api/documents/[documentId] - Permanent Hard Delete (Archive Vault only)
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ documentId: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const { documentId } = await params;
    const document = await db.document.findUnique({
      where: { id: documentId },
      include: { uploadedBy: true },
    });

    if (!document) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    const isAdmin = user.role === "ADMIN";
    const uploaderRole = document.uploadedBy?.role || (document.category === "LOA_DOCUMENT" ? "NODAL_OFFICER" : "CONTRACTOR");
    const canUserDelete = isAdmin || user.role === uploaderRole;

    // RULE: Only uploader role (or Admin) can hard delete document!
    if (!canUserDelete) {
      return NextResponse.json(
        { error: "Only the role who uploaded this document (or Admin) has permission to delete it." },
        { status: 403 }
      );
    }

    // Contractor cannot hard delete locked file
    if (user.role === "CONTRACTOR" && document.isLocked) {
      return NextResponse.json(
        { error: "Cannot hard delete document locked by Nodal Officer." },
        { status: 403 }
      );
    }

    await db.document.delete({
      where: { id: documentId },
    });

    return NextResponse.json({ message: "Document permanently deleted from cloud." });
  } catch (error: any) {
    console.error("Hard Delete Document Error:", error);
    return NextResponse.json({ error: error.message || "Failed to delete document" }, { status: 500 });
  }
}
