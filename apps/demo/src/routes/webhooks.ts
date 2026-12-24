import type { FastifyPluginAsync } from "fastify";

export const webhookRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post("/webhooks/paybridge", {
    config: { rawBody: true },
  }, async (request, reply) => {
    const rawBody = (request as any).rawBody;
    const body = request.body;

    fastify.log.info({ rawBody: rawBody?.toString?.() ?? rawBody, body }, "Received PayBridge webhook");

    // TODO: verify signature once PayBridge documents an outgoing webhook signing contract.
    // For now, accept and log.

    return reply.code(200).send({ received: true });
  });
};
