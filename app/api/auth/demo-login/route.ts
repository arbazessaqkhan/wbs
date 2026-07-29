import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ProjectStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const { role } = await req.json();
    const targetRole = role || "NODAL_OFFICER";

    const emailMap: Record<string, string> = {
      NODAL_OFFICER: "nodal.officer@jkspdc.in",
      CONTRACTOR: "contractor@hydrotech.in",
      SITE_ENGINEER: "site.eng@jkspdc.in",
      FINANCE_OFFICER: "finance@jkspdc.in",
      MANAGEMENT: "md@jkspdc.in",
      ADMIN: "admin@jkspdc.in",
    };

    const nameMap: Record<string, string> = {
      NODAL_OFFICER: "Er. Ramesh Kumar (Nodal Officer)",
      CONTRACTOR: "HydroTech Engineering Pvt Ltd",
      SITE_ENGINEER: "Er. Altaf Hussain (Site Engineer)",
      FINANCE_OFFICER: "Sunil Sharma (Finance Officer)",
      MANAGEMENT: "Managing Director (MD Reviewer)",
      ADMIN: "System Administrator",
    };

    const targetEmail = emailMap[targetRole] || "nodal.officer@jkspdc.in";
    const targetName = nameMap[targetRole] || "Demo User";

    // Find or create user
    let user = await db.user.findUnique({
      where: { email: targetEmail },
    });

    if (!user) {
      user = await db.user.create({
        data: {
          email: targetEmail,
          name: targetName,
          role: targetRole,
        },
      });
    }

    // Seed sample projects if DB is empty
    const projectCount = await db.project.count();
    if (projectCount === 0) {
      await db.project.create({
        data: {
          title: "SITC of Hydro-Electric Early Warning & Flood Alarm System at Chenab HEP",
          code: "JKSPDC-HEP-2026-01",
          loaNumber: "LOA/JKSPDC/2026/884",
          loaDate: new Date("2026-01-15"),
          contractorName: "HydroTech Engineering Pvt Ltd",
          contractorEmail: "contractor@hydrotech.in",
          contractValue: 45000000,
          status: "IN_PROGRESS",
          baselineLocked: true,
          baselineLockedAt: new Date("2026-02-01"),
          isEwsProject: true,
          ewsWaterMarked: true,
          ewsHooterInstalled: true,
          ewsTriggerTested: true,
          phases: {
            create: [
              {
                title: "Work Breakdown Schedule (WBS) & Document Submission",
                type: "DOCUMENT_SUBMISSION",
                sequenceOrder: 1,
                plannedStart: new Date("2026-01-20"),
                plannedEnd: new Date("2026-02-15"),
                actualStart: new Date("2026-01-20"),
                actualEnd: new Date("2026-02-10"),
                status: "APPROVED",
                gateApproved: true,
              },
              {
                title: "Detailed Engineering Design & Vendor Approval",
                type: "DESIGN",
                sequenceOrder: 2,
                plannedStart: new Date("2026-02-16"),
                plannedEnd: new Date("2026-04-30"),
                actualStart: new Date("2026-02-16"),
                status: "APPROVED",
                isGatePhase: true,
                gateApproved: true,
                designBy: "CONTRACTOR",
              },
              {
                title: "Procurement of Ultrasonic Level Sensors & Industrial Alarm Systems",
                type: "PROCUREMENT",
                sequenceOrder: 3,
                plannedStart: new Date("2026-05-01"),
                plannedEnd: new Date("2026-06-30"),
                actualStart: new Date("2026-05-01"),
                status: "IN_PROGRESS",
              },
              {
                title: "Supply, Installation, Testing & Commissioning (SITC)",
                type: "SITC",
                sequenceOrder: 4,
                plannedStart: new Date("2026-07-01"),
                plannedEnd: new Date("2026-09-30"),
                status: "PENDING",
                isGatePhase: true,
              },
            ],
          },
          payments: {
            create: [
              {
                title: "Advance Against Approved Engineering Design (Phase 2)",
                amount: 9000000,
                dueAmount: 9000000,
                status: "ELIGIBLE",
                milestoneApproved: true,
                docsComplete: true,
                siteVerified: true,
              },
              {
                title: "Milestone Payment upon Supply Delivery at Site",
                amount: 18000000,
                dueAmount: 18000000,
                status: "DUE",
                milestoneApproved: false,
                docsComplete: false,
                siteVerified: false,
              },
            ],
          },
          documents: {
            create: [
              {
                title: "WBS Schedule & PERT Diagram",
                category: "WBS",
                fileUrl: "https://example.com/docs/wbs-pert.pdf",
                version: 1,
                isLatest: true,
                status: "APPROVED",
                uploadedById: user.id,
              },
              {
                title: "Early Warning Alarm Electrical Schematic Design",
                category: "Design",
                fileUrl: "https://example.com/docs/schematics-v2.pdf",
                version: 2,
                isLatest: true,
                status: "APPROVED",
                uploadedById: user.id,
              },
            ],
          },
          pertNodes: {
            create: [
              {
                activityName: "WBS & Initial Submissions",
                durationDays: 25,
                earliestStart: 0,
                earliestFinish: 25,
                latestStart: 0,
                latestFinish: 25,
                slack: 0,
                isCritical: true,
                predecessors: "[]",
              },
              {
                activityName: "Design Approval Gate",
                durationDays: 74,
                earliestStart: 25,
                earliestFinish: 99,
                latestStart: 25,
                latestFinish: 99,
                slack: 0,
                isCritical: true,
                predecessors: "[]",
              },
              {
                activityName: "Equipment Procurement",
                durationDays: 60,
                earliestStart: 99,
                earliestFinish: 159,
                latestStart: 99,
                latestFinish: 159,
                slack: 0,
                isCritical: true,
                predecessors: "[]",
              },
              {
                activityName: "SITC & Commissioning",
                durationDays: 91,
                earliestStart: 159,
                earliestFinish: 250,
                latestStart: 159,
                latestFinish: 250,
                slack: 0,
                isCritical: true,
                predecessors: "[]",
              },
            ],
          },
        },
      });

      // Second project pending baseline lock
      await db.project.create({
        data: {
          title: "Renovation & Modernization of 3x9MW Ganderbal Hydro Power House",
          code: "JKSPDC-HEP-2026-02",
          loaNumber: "LOA/JKSPDC/2026/912",
          loaDate: new Date("2026-03-01"),
          contractorName: "PowerGrid Infra Solutions Ltd",
          contractorEmail: "projects@powergridinfra.in",
          contractValue: 120000000,
          status: "AWARD",
          baselineLocked: false,
          isEwsProject: false,
        },
      });
    }

    const response = NextResponse.json({
      success: true,
      user,
      role: targetRole,
    });

    // Set demo_role cookie so client side and dashboard layout read the exact selected demo role!
    response.cookies.set("demo_role", targetRole, {
      httpOnly: false,
      path: "/",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60,
    });

    response.cookies.set("demo_name", targetName, {
      httpOnly: false,
      path: "/",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60,
    });

    return response;
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to log in" }, { status: 500 });
  }
}
