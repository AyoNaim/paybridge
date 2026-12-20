import Fastify from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rawBody from "fastify-raw-body";

import { env } from "./config/env.js";
import { healthRoutes } from "./routes/health.routes.js";
import { paymentsRoutes } from "./routes/payments.routes.js";
import { webhooksRoutes } from "./routes/webhooks.routes.js";
import { dashboardRoutes } from "./routes/dashboard.routes.js";

/**
 * Creates and configures the Fastify server instance.
 */
export async function createServer() {
    const fastify = Fastify({
        logger: true,
    });

    // Security and Cross-Origin rules
    await fastify.register(cors, {
        origin: env.CORS_ORIGINS,
    });
    await fastify.register(helmet);

    await fastify.register(rawBody, {
        global: false,
        runFirst: true,
        field: "rawBody",
        encoding: false,
    });

    await fastify.register(healthRoutes, { prefix: "/health" });
    await fastify.register(paymentsRoutes, { prefix: "/payments" });
    await fastify.register(webhooksRoutes, { prefix: "/webhooks" });
    await fastify.register(dashboardRoutes, { prefix: "/dashboard" });

    return fastify;
}

/**
 * Starts the server and listens for incoming visitors.
 */
export async function startServer() {
    const fastify = await createServer();

    try {
        const address = await fastify.listen({
            port: env.PORT,
            host: env.HOST,
        });
        fastify.log.info(`Base Station is running at ${address}`);
    } catch (err) {
        fastify.log.error(err);
        process.exit(1);
    }
}
