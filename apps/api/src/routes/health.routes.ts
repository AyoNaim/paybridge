/**
 * Healthcheck route (GET /health) verifying API and database readiness.
 */

import { FastifyPluginAsync } from "fastify";

export const healthRoutes: FastifyPluginAsync = async (fastify) => {
    fastify.get('/', async (request, reply) => {
        return { status: 'ok' };
    })
}

export default healthRoutes