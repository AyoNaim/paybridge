import { NextRequest, NextResponse } from "next/server";

import {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  createSessionToken,
  verifySubmittedSecret,
} from "@/lib/session";

export async function POST(request: NextRequest) {
  let secret: unknown;

  try {
    const body = (await request.json()) as { secret?: unknown };
    secret = body.secret;
  } catch {
    return NextResponse.json(
      { message: "Invalid JSON request body" },
      { status: 400 },
    );
  }

  if (typeof secret !== "string" || secret.length === 0) {
    return NextResponse.json(
      { message: "Dashboard secret is required" },
      { status: 400 },
    );
  }

  if (!verifySubmittedSecret(secret)) {
    return NextResponse.json(
      { message: "Invalid dashboard secret" },
      { status: 401 },
    );
  }

  const response = NextResponse.json({ message: "Authenticated" });
  response.cookies.set(SESSION_COOKIE_NAME, createSessionToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });

  return response;
}
