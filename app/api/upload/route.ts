import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { getStorageProvider } from "@/lib/cloud/storage";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    const formData = await req.formData();

    const projectId = formData.get("projectId") as string | null;
    const category = (formData.get("category") as string | null) || "GENERAL";
    const baseTitle = formData.get("title") as string | null;
    const description = (formData.get("description") as string | null) || null;
    const phaseId = formData.get("phaseId") as string | null;
    const milestoneId = formData.get("milestoneId") as string | null;

    // Collect all uploaded files (single 'file' or multiple 'files' / 'documents')
    const filesToProcess: File[] = [];

    const fileEntries = formData.getAll("files");
    fileEntries.forEach((f) => {
      if (f instanceof File) filesToProcess.push(f);
    });

    const singleFile = formData.get("file");
    if (singleFile instanceof File && !filesToProcess.includes(singleFile)) {
      filesToProcess.push(singleFile);
    }

    const docFiles = formData.getAll("documents");
    docFiles.forEach((f) => {
      if (f instanceof File && !filesToProcess.includes(f)) filesToProcess.push(f);
    });

    if (filesToProcess.length === 0) {
      return NextResponse.json({ error: "At least one file is required" }, { status: 400 });
    }

    // Check if projectId is provided and points to a real project
    let targetProject: any = null;
    if (projectId) {
      targetProject = await db.project.findUnique({
        where: { id: projectId },
        select: { id: true, companyId: true, contractorEmail: true },
      });
    }

    // Verify user assignment to project if targeting a project
    const isAdminOrManagement =
      !user ||
      user.role === "ADMIN" ||
      user.role === "MANAGEMENT" ||
      user.role.toUpperCase().includes("ADMIN");

    if (targetProject && !isAdminOrManagement && user) {
      const assignment = await db.projectUser.findFirst({
        where: { projectId: targetProject.id, userId: user.id },
      });
      const isCompany = user.companyId && targetProject.companyId === user.companyId;
      const isEmail =
        targetProject.contractorEmail &&
        user.email &&
        targetProject.contractorEmail.toLowerCase() === user.email.toLowerCase();

      if (!assignment && !isCompany && !isEmail) {
        return NextResponse.json(
          { error: "Access denied. You are not assigned to this project." },
          { status: 403 }
        );
      }
    }

    const storage = getStorageProvider();
    const createdDocuments: any[] = [];
    const uploadedFiles: any[] = [];

    for (let i = 0; i < filesToProcess.length; i++) {
      const file = filesToProcess[i];
      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      const timestamp = Date.now();
      const safeName = `${timestamp}-${i}-${file.name}`.replace(/\s+/g, "_");
      const storageKey = targetProject ? `${targetProject.id}/${safeName}` : `general/${safeName}`;

      const fileUrl = await storage.upload(storageKey, buffer, file.type || "application/octet-stream");

      if (targetProject) {
        // Title determination: if user gave a base title and multiple files, append index/name or use base title
        let title = baseTitle || file.name;
        if (filesToProcess.length > 1 && baseTitle) {
          title = `${baseTitle} (${file.name})`;
        }

        // Versioning logic
        const existingVersions = await db.document.findMany({
          where: { projectId: targetProject.id, title },
          orderBy: { version: "desc" },
        });

        const nextVersion = existingVersions.length > 0 ? existingVersions[0].version + 1 : 1;

        if (existingVersions.length > 0) {
          await db.document.updateMany({
            where: { projectId: targetProject.id, title },
            data: { isLatest: false },
          });
        }

        // Ensure uploader user exists in DB to prevent foreign key violation
        let targetUserId = user?.id || "system";
        let existingUploader = await db.user.findUnique({ where: { id: targetUserId } });
        if (!existingUploader) {
          existingUploader = await db.user.create({
            data: {
              id: targetUserId,
              name: user?.name || "System User",
              email: user?.email || `user-${Date.now()}@jkspdc.in`,
              role: user?.role || "CONTRACTOR",
            },
          });
        }

        const docData: any = {
          projectId: targetProject.id,
          phaseId: phaseId || null,
          milestoneId: milestoneId || null,
          title,
          category,
          fileUrl,
          fileSize: file.size,
          mimeType: file.type,
          version: nextVersion,
          isLatest: true,
          status: "SUBMITTED",
          uploadedById: existingUploader.id,
        };

        if (description) {
          docData.description = description;
        }

        const document = await db.document.create({
          data: docData,
          include: {
            uploadedBy: { select: { name: true, role: true, email: true } },
          },
        });

        // If category is LOA_DOCUMENT or SIGNED_AGREEMENT, synchronize project columns
        if (category === "LOA_DOCUMENT" || category === "LOA") {
          await db.project.update({
            where: { id: targetProject.id },
            data: { loaDocumentUrl: fileUrl },
          });
        } else if (category === "SIGNED_AGREEMENT" || category === "AGREEMENT") {
          await db.project.update({
            where: { id: targetProject.id },
            data: { agreementDocumentUrl: fileUrl },
          });
        }

        createdDocuments.push(document);
      } else {
        uploadedFiles.push({
          fileUrl,
          fileName: file.name,
          fileSize: file.size,
          mimeType: file.type || "application/octet-stream",
        });
      }
    }

    if (targetProject) {
      return NextResponse.json(
        filesToProcess.length === 1 ? createdDocuments[0] : { count: createdDocuments.length, documents: createdDocuments },
        { status: 201 }
      );
    } else {
      return NextResponse.json(
        filesToProcess.length === 1 ? uploadedFiles[0] : { count: uploadedFiles.length, files: uploadedFiles },
        { status: 201 }
      );
    }
  } catch (error: any) {
    console.error("Upload API Error:", error);
    return NextResponse.json({ error: error.message || "File upload failed" }, { status: 500 });
  }
}
