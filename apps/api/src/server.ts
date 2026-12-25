import { createHash, timingSafeEqual } from "node:crypto";
import Fastify from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import rawBody from "fastify-raw-body";

import { env } from "./config/env.js";
import healthRoutes from "./routes/health.routes.js";
import { paymentRoutes } from "./routes/payments.routes.js";
import { webhooksRoutes } from "./routes/webhooks.routes.js";
import { dashboardRoutes } from "./routes/dashboard.routes.js";
import { webhookWorker } from "./worker/webhook.worker.js";
import { authRoutes } from "./routes/auth.routes.js";

function secretsMatch(provided: string, expected: string): boolean {
    const providedHash = createHash("sha256").update(provided).digest();
    const expectedHash = createHash("sha256").update(expected).digest();
    return timingSafeEqual(providedHash, expectedHash);
}

function isPublicPath(url: string): boolean {
    const path = url.split("?")[0] ?? "";

    return (
        path === "/health" ||
        path.startsWith("/health/") ||

        path === "/webhooks" ||
        path.startsWith("/webhooks/") ||

        path === "/api/auth" ||
        path.startsWith("/api/auth/")
    );
}

/**
 * Creates and configures the Fastify server instance.
 */
export async function createServer() {
    const fastify = Fastify({
        logger: true,
    });

    // Security, CORS, and rate limiting
    await fastify.register(cors, {
        origin: env.CORS_ORIGINS,
    });
    await fastify.register(helmet);
    await fastify.register(rateLimit, {
        max: 100,
        timeWindow: "1 minute",
    });

    await fastify.register(rawBody, {
        global: false,
        runFirst: true,
        field: "rawBody",
        encoding: false,
    });
    // Single-secret bearer auth for /payments/* and /dashboard/*
    fastify.addHook("preHandler", async (request, reply) => {
        if (request.method === "OPTIONS" || isPublicPath(request.url)) {
            return;
        }

        const authHeader = request.headers.authorization;
        const expectedHeader = `Bearer ${env.DASHBOARD_AUTH_SECRET}`;

        if (
            typeof authHeader !== "string" ||
            !secretsMatch(authHeader, expectedHeader)
        ) {
            return reply.code(401).send({
                error: "Unauthorized",
                message: "Valid Bearer authorization token is required.",
            });
        }
    });

    // Stop the background worker cleanly when Fastify closes
    fastify.addHook("onClose", async () => {
        webhookWorker.stop();
    });

    await fastify.register(healthRoutes, { prefix: "/health" });
    await fastify.register(paymentRoutes, { prefix: "/payments" });
    await fastify.register(webhooksRoutes, { prefix: "/webhooks" });
    await fastify.register(dashboardRoutes, { prefix: "/dashboard" });
    await fastify.register(authRoutes);
    return fastify;
}

/**
 * Starts the HTTP server, background webhook worker, and graceful shutdown handlers.
 */
export async function startServer() {
    const fastify = await createServer();

    const shutdown = async () => {
        try {
            await fastify.close();
            process.exit(0);
        } catch (err) {
            fastify.log.error(err);
            process.exit(1);
        }
    };

    process.once("SIGINT", () => void shutdown());
    process.once("SIGTERM", () => void shutdown());

    try {
        const address = await fastify.listen({
            port: env.PORT,
            host: env.HOST,
        });
        webhookWorker.start();
        fastify.log.info(`PayBridge API is running at ${address}`);
    } catch (err) {
        fastify.log.error(err);
        process.exit(1);
    }
}

startServer().catch((err) => {
    console.error("Failed to start PayBridge API:", err);
    process.exit(1);
});