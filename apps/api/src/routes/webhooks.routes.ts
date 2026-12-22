/**
 * Inbound provider webhook routes (POST /webhooks/paystack, POST /webhooks/flutterwave)
 * using route-scoped raw-body capture before JSON parsing.
 */
import type { FastifyPluginAsync } from "fastify";
import { PayBridgeClient } from "@paybridge/sdk";
import { env } from "../config/env.js";
import prisma from "../persistence/db.js";

type Provider = "paystack" | "flutterwave";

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

    fastify.post<{ Params: { provider: string } }>("/:provider", {
        config: { rawBody: true }
    }, async (request, reply) => {
        const { provider } = request.params;

        if (provider !== "paystack" && provider !== "flutterwave") {
            return reply.code(400).send({ error: "Unsupported provider" });
        }

        const rawBody = (request as any).rawBody;
        if (!rawBody) {
            return reply.code(400).send({ error: "Missing raw body for signature verification" });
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

        await prisma.webhookEvent.create({
            data: {
                provider,
                payload: event as any,
                dedupKey: event.dedupKey,
                status: "pending"
            }
        });

        return reply.code(200).send({
            message: "Webhook accepted and queued for processing"
        });
    });
};

