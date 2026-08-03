import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

// Default System Settings state
let systemSettings = {
  storageProvider: "S3_CLOUD",
  s3BucketName: "jkspdc-wbs-documents-cloud",
  maxUploadSizeMb: 50,
  enableCloudEncryption: true,
  sessionTimeoutMins: 60,
  maxLoginAttempts: 5,
  maintenanceMode: false,
  smtpHost: "mail.jkspdc.in",
  smtpPort: 587,
  senderEmail: "notifications@jkspdc.in",
  enableAutomatedDelayAlerts: true,
  lastVacuumDate: new Date().toISOString(),
};

// GET /api/admin/settings
export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Access denied. Admin role required." }, { status: 403 });
    }

    return NextResponse.json(systemSettings);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch settings" }, { status: 500 });
  }
}

// POST /api/admin/settings - Save Settings
export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Access denied. Admin role required." }, { status: 403 });
    }

    const body = await req.json();
    systemSettings = { ...systemSettings, ...body };

    return NextResponse.json({
      message: "System settings updated successfully",
      settings: systemSettings,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to save settings" }, { status: 500 });
  }
}
