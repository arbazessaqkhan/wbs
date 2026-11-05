import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST() {
  return NextResponse.json(
    {
      error: "Demo login is permanently disabled. Please use official email and password credentials to log in.",
    },
    { status: 410 }
  );
}

export async function GET() {
  return NextResponse.json(
    {
      error: "Demo login is permanently disabled.",
    },
    { status: 410 }
  );
}
