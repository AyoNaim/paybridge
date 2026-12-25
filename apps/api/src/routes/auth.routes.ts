
import type { FastifyInstance } from "fastify";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../auth/auth.js";
import { env } from "../config/env.js";

export async function authRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: ["GET", "POST"],
        url: "/api/auth/*",

        async handler(request, reply) {
            try {
                const url = new URL(request.url, env.BETTER_AUTH_URL);

                const headers = fromNodeHeaders(request.headers);

                // The body will be serialized again below.
                headers.delete("content-length");
                headers.delete("transfer-encoding");

                const hasBody =
                    request.method !== "GET" &&
                    request.method !== "HEAD" &&
                    request.body !== undefined;

                const authRequest = new Request(url, {
                    method: request.method,
                    headers,
                    ...(hasBody
                        ? { body: JSON.stringify(request.body) }
                        : {}),
                });

                const response = await auth.handler(authRequest);

                reply.status(response.status);

                response.headers.forEach((value, key) => {
                    if (key.toLowerCase() !== "set-cookie") {
                        reply.header(key, value);
                    }
                });

                // Preserve individual cookies rather than combining them.
                const cookies = response.headers.getSetCookie();

                if (cookies.length > 0) {
                    reply.header("set-cookie", cookies);
                }

                const responseBody = await response.arrayBuffer();

                return reply.send(Buffer.from(responseBody));
            } catch (error) {
                fastify.log.error(error, "Better Auth request failed");

                return reply.status(500).send({
                    error: "Internal authentication error",
                });
            }
        },
    });
}
