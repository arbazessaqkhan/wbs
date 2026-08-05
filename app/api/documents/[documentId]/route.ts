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
      include: { uploadedBy: { select: { id: true, name: true, role: true } } },
    });

    console.log("DEBUG DOCUMENT ACTION:", {
      userId: user.id,
      userRole: user.role,
      action,
      documentId,
      documentExists: !!document,
      documentUploadedById: document?.uploadedById
    });

    if (!document) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    const dbUser = await db.user.findUnique({
      where: { id: user.id },
    });

    const resolvedRole = (dbUser?.role || user.role || "").toUpperCase();
    const resolvedName = dbUser?.name || user.name || "User";

    const isAdmin = resolvedRole === "ADMIN";
    const isNodal = resolvedRole === "NODAL_OFFICER";
    const canLock = isAdmin || isNodal;

    // Ownership-based delete: only the actual uploader or Admin can delete
    const isOwner = user.id === document.uploadedById;
    const canUserDelete = isAdmin || isOwner;

    // === LOCK ===
    if (action === "lock") {
      if (!canLock) {
        return NextResponse.json({ error: "Only Nodal Officer or Admin can lock documents" }, { status: 403 });
      }
      const updated = await db.document.update({
        where: { id: documentId },
        data: {
          isLocked: true,
          lockedAt: new Date(),
        },
      });
      return NextResponse.json(updated);
    }

    // === UNLOCK ===
    if (action === "unlock") {
      if (!canLock) {
        return NextResponse.json({ error: "Only Nodal Officer or Admin can unlock documents" }, { status: 403 });
      }
      const updated = await db.document.update({
        where: { id: documentId },
        data: {
          isLocked: false,
          lockedAt: null,
        },
      });
      return NextResponse.json(updated);
    }

    // === SOFT-DELETE ===
    if (action === "soft-delete") {
      if (!canUserDelete) {
        return NextResponse.json(
          { error: "Only the uploader or Admin can delete this document." },
          { status: 403 }
        );
      }

      // If file is locked and Contractor tries to delete:
      // Hide on contractor side only, but preserve on Nodal Officer side
      if (resolvedRole === "CONTRACTOR" && document.isLocked) {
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

    // === RESTORE ===
    if (action === "restore") {
      const updated = await db.document.update({
        where: { id: documentId },
        data: { isArchived: false, archivedAt: null, hiddenForContractor: false } as any,
      });
      return NextResponse.json(updated);
    }

    // === DOCUMENT REVIEW & APPROVAL WORKFLOW (NODAL OFFICER / ADMIN) ===
    if (action === "approve" || action === "request-revision" || action === "reject") {
      if (!canLock) {
        return NextResponse.json(
          { error: "Only Nodal Officer or System Admin can review and approve documents." },
          { status: 403 }
        );
      }

      const notes = body.reviewNotes || body.feedback || "";
      let newStatus = "APPROVED";
      let statusTitle = "Approved";

      if (action === "request-revision") {
        newStatus = "REVISION_REQUESTED";
        statusTitle = "Revision Requested";
      } else if (action === "reject") {
        newStatus = "REJECTED";
        statusTitle = "Rejected";
      }

      const updated = await db.document.update({
        where: { id: documentId },
        data: {
          status: newStatus,
          reviewNotes: notes,
          approvedById: action === "approve" ? user.id : undefined,
        },
        include: {
          uploadedBy: { select: { id: true, name: true, role: true } },
          approvedBy: { select: { id: true, name: true, role: true } },
        },
      });

      // Send in-app notification to the uploader
      try {
        if (document.uploadedById) {
          await db.notification.create({
            data: {
              userId: document.uploadedById,
              projectId: document.projectId,
              title: `Document ${statusTitle}: ${document.title}`,
              message: notes ? `Notes: ${notes}` : `Your document '${document.title}' has been marked as ${statusTitle.toLowerCase()}.`,
            },
          });
        }
      } catch (e) {
        console.error("Failed to send document review notification:", e);
      }

      // Log permanent communication entry for audit log history
      try {
        await db.communication.create({
          data: {
            projectId: document.projectId,
            senderId: user.id,
            recipientRole: updated.uploadedBy?.role || "CONTRACTOR",
            subject: `[Document Review] ${statusTitle}: ${document.title}`,
            message: notes
              ? `Document: ${document.title} (v${document.version})\nReview Decision: ${statusTitle}\nTechnical Remarks: ${notes}`
              : `Document: ${document.title} (v${document.version})\nReview Decision: ${statusTitle}`,
          },
        });
      } catch (e) {
        console.error("Failed to log document review communication:", e);
      }

      return NextResponse.json({
        message: `Document successfully marked as ${statusTitle}`,
        document: updated,
      });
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
      include: { uploadedBy: { select: { id: true, name: true, role: true } } },
    });

    if (!document) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    const dbUser = await db.user.findUnique({
      where: { id: user.id },
    });

    const resolvedRole = (dbUser?.role || user.role || "").toUpperCase();
    const isAdmin = resolvedRole === "ADMIN";
    const isOwner = user.id === document.uploadedById;
    const canUserDelete = isAdmin || isOwner;

    if (!canUserDelete) {
      return NextResponse.json(
        { error: "Only the uploader or Admin can permanently delete this document." },
        { status: 403 }
      );
    }

    // Contractor cannot hard delete locked file
    if (resolvedRole === "CONTRACTOR" && document.isLocked) {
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
