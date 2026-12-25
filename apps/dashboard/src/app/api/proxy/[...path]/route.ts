import { NextRequest, NextResponse } from "next/server";

import { getServerApiBaseUrl } from "@/lib/session";

async function proxyRequest(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;

  // Only allow dashboard API endpoints through this proxy.
  if (!path.length || path[0] !== "dashboard") {
    return NextResponse.json(
      { message: "Forbidden proxy path" },
      { status: 403 },
    );
  }

  const targetPath = path.map(encodeURIComponent).join("/");
  const targetUrl = `${getServerApiBaseUrl()}/${targetPath}${request.nextUrl.search}`;

  // Forward the original session cookie to Fastify.
  const headers = new Headers();

  const cookie = request.headers.get("cookie");
  if (cookie) {
    headers.set("cookie", cookie);
  }

  const contentType = request.headers.get("content-type");
  if (contentType) {
    headers.set("content-type", contentType);
  }

  const accept = request.headers.get("accept");
  if (accept) {
    headers.set("accept", accept);
  }

  try {
    const init: RequestInit = {
      method: request.method,
      headers,
      cache: "no-store",
      redirect: "manual",
    };

    if (request.method !== "GET" && request.method !== "HEAD") {
      init.body = await request.arrayBuffer();
    }

    const upstream = await fetch(targetUrl, init);

    const responseHeaders = new Headers();

    const responseContentType = upstream.headers.get("content-type");
    if (responseContentType) {
      responseHeaders.set("content-type", responseContentType);
    }

    return new NextResponse(await upstream.arrayBuffer(), {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch (error) {
    console.error("Dashboard API proxy error:", error);

    return NextResponse.json(
      { message: "Dashboard API unavailable" },
      { status: 502 },
    );
  }
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PATCH = proxyRequest;
export const PUT = proxyRequest;
export const DELETE = proxyRequest;
