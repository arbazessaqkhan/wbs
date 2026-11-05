import { auth } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";
import { NextRequest, NextResponse } from "next/server";

const handlers = toNextJsHandler(auth);

export async function POST(req: NextRequest) {
  const url = new URL(req.url);
  // Requirement 2: Do not introduce unrestricted public registration
  if (url.pathname.endsWith("/sign-up/email")) {
    return NextResponse.json(
      { error: "Public registration is disabled. User accounts must be created by an administrator." },
      { status: 403 }
    );
  }
  return handlers.POST(req);
}

export const GET = handlers.GET;
