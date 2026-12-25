
import { NextRequest, NextResponse } from "next/server";

const API_BASE_URL =
    process.env.API_BASE_URL || "http://localhost:4000";

async function proxyAuthRequest(request: NextRequest) {
    const targetUrl = new URL(
        `${request.nextUrl.pathname}${request.nextUrl.search}`,
        API_BASE_URL,
    );

    const headers = new Headers(request.headers);

    // These belong to the original browser-to-Next.js connection.
    headers.delete("host");
    headers.delete("content-length");
    headers.delete("connection");
    headers.delete("accept-encoding");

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

        upstream.headers.forEach((value, key) => {
            const lowerKey = key.toLowerCase();

            if (
                lowerKey !== "set-cookie" &&
                lowerKey !== "content-length" &&
                lowerKey !== "content-encoding" &&
                lowerKey !== "transfer-encoding" &&
                lowerKey !== "connection"
            ) {
                responseHeaders.set(key, value);
            }
        });

        // Preserve every Set-Cookie header independently.
        for (const cookie of upstream.headers.getSetCookie()) {
            responseHeaders.append("Set-Cookie", cookie);
        }

        return new NextResponse(await upstream.arrayBuffer(), {
            status: upstream.status,
            headers: responseHeaders,
        });
    } catch {
        return NextResponse.json(
            { message: "Authentication service unavailable" },
            { status: 502 },
        );
    }
}

export const GET = proxyAuthRequest;
export const POST = proxyAuthRequest;
