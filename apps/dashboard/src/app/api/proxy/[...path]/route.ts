import { NextRequest, NextResponse } from "next/server";

import {
  SESSION_COOKIE_NAME,
  getDashboardAuthSecret,
  getServerApiBaseUrl,
  verifySessionToken,
} from "@/lib/session";

async function proxyRequest(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const sessionCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!verifySessionToken(sessionCookie)) {
    return NextResponse.json(
      { message: "Authentication required" },
      { status: 401 },
    );
  }

  const { path } = await context.params;
  if (!path.length || path[0] !== "dashboard") {
    return NextResponse.json(
      { message: "Forbidden proxy path" },
      { status: 403 },
    );
  }

  const targetPath = path.map(encodeURIComponent).join("/");
  const targetUrl = `${getServerApiBaseUrl()}/${targetPath}${request.nextUrl.search}`;

  const headers = new Headers();
  headers.set("Authorization", `Bearer ${getDashboardAuthSecret()}`);

  const contentType = request.headers.get("content-type");
  if (contentType) {
    headers.set("Content-Type", contentType);
  }

  const init: RequestInit = {
    method: request.method,
    headers,
    cache: "no-store",
  };

  if (request.method !== "GET" && request.method !== "HEAD") {
    const bodyText = await request.text();
    if (bodyText.length > 0) {
      init.body = bodyText;
    }
  }

  const upstream = await fetch(targetUrl, init);
  const responseBody = await upstream.text();

  return new NextResponse(responseBody, {
    status: upstream.status,
    headers: {
      "Content-Type":
        upstream.headers.get("content-type") ?? "application/json",
    },
  });
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PATCH = proxyRequest;
export const PUT = proxyRequest;
export const DELETE = proxyRequest;
