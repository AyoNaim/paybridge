/**
 * Inbound provider webhook routes (POST /webhooks/paystack, POST /webhooks/flutterwave)
 * using route-scoped raw-body capture before JSON parsing.
 * Public routes: no session required. Signature verification is mandatory.
 * Optional projectId scoping via query parameter.
 */
import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { PayBridgeClient } from "@paybridge/sdk";
import { env } from "../config/env.js";
import prisma from "../persistence/db.js";
import { findProviderConfigByProvider } from "../persistence/provider-config.repo.js";

type Provider = "paystack" | "flutterwave";

const projectQuerySchema = z.object({
    projectId: z.string().min(1).optional(),
});

export const webhooksRoutes: FastifyPluginAsync = async (fastify) => {
    const client = new PayBridgeClient({
        providers: {
            paystack: {
                secretKey: env.PAYSTACK_SECRET_KEY
            },
            flutterwave: {
                secretKey: env.FLUTTERWAVE_SECRET_KEY,
                webhookSecretHash: env.FLUTTERWAVE_WEBHOOK_SECRET
            }
        }
    });

    fastify.post<{ Params: { provider: string }; Querystring: { projectId?: string } }>("/:provider", {
        config: { rawBody: true }
    }, async (request, reply) => {
        const { provider } = request.params;
        const parsed = projectQuerySchema.safeParse(request.query);

        if (provider !== "paystack" && provider !== "flutterwave") {
            return reply.code(400).send({ error: "Unsupported provider" });
        }

        const rawBody = (request as any).rawBody;
        if (!rawBody) {
            return reply.code(400).send({ error: "Missing raw body for signature verification" });
        }

        const projectId = parsed.success ? parsed.data.projectId : undefined;

        const pc = await findProviderConfigByProvider(provider, projectId);
        if (!pc) {
            return reply.code(404).send({ error: "Provider connection not found" });
        }

        const isValid = client.verifyWebhookSignature({
            provider: provider as Provider,
            rawBody,
            headers: request.headers as Record<string, string>
        });

        if (!isValid) {
            return reply.code(401).send({ error: "Invalid webhook signature" });
        }

        const event = client.normaliseWebhookEvent({
            provider: provider as Provider,
            rawBody
        });

        try {
            await prisma.webhookEvent.create({
                data: {
                    providerConfigId: pc.id,
                    eventType: event.type,
                    payload: event as any,
                    dedupKey: event.dedupKey,
                    status: "pending"
                }
            });
        } catch (error: any) {
            if (error.code === "P2002") {
                return reply.code(200).send({ message: "Duplicate event ignored" });
            }
            throw error;
        }

        return reply.code(200).send({
            message: "Webhook accepted and queued for processing"
        });
    });
};
