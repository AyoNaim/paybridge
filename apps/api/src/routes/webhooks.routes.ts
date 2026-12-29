
/**
 * Inbound provider webhook routes:
 * POST /webhooks/paystack/:token
 * POST /webhooks/flutterwave/:token
 *
 * Public routes: no session required.
 * Signature verification is mandatory.
 * Each webhook is resolved to its project-specific ProviderConfig.
 */

import type { FastifyPluginAsync } from "fastify";
import { PayBridgeClient, WebhookHeaders } from "@paybridge/sdk";
import type { ProviderConfig } from "@prisma/client";

import prisma from "../persistence/db.js";

import type { Prisma } from "@prisma/client";
import { persistWebhookEventAndCreateDeliveries } from "../services/webhook-delivery.service.js";

type Provider = "paystack" | "flutterwave";

/**
 * Creates a PayBridge client using the credentials
 * belonging to the specific provider configuration.
 */
function createProjectClient(
    provider: Provider,
    config: ProviderConfig,
): PayBridgeClient {
    if (provider === "paystack") {
        return new PayBridgeClient({
            providers: {
                paystack: {
                    secretKey: config.secretKey,
                },
            },
        });
    }

    if (!config.webhookSecretHash) {
        throw new Error(
            "Flutterwave webhook secret hash is missing from provider configuration.",
        );
    }

    return new PayBridgeClient({
        providers: {
            flutterwave: {
                secretKey: config.secretKey,
                webhookSecretHash: config.webhookSecretHash,
            },
        },
    });
}

export const webhooksRoutes: FastifyPluginAsync = async (fastify) => {
    fastify.post<{
        Params: {
            provider: string;
            token: string;
        };
    }>(
        "/:provider/:token",
        {
            config: { rawBody: true },
        },
        async (request, reply) => {
            const { provider, token } = request.params;

            // 1. Validate provider.
            if (provider !== "paystack" && provider !== "flutterwave") {
                return reply.code(400).send({
                    error: "Unsupported provider",
                });
            }

            // 2. Get the original request body for signature verification.
            const rawBody = (request as any).rawBody as Buffer | undefined;

            if (!rawBody) {
                return reply.code(400).send({
                    error: "Missing raw body for signature verification",
                });
            }

            // 3. Resolve the exact provider configuration using its token.
            const config = await prisma.providerConfig.findUnique({
                where: {
                    webhookToken: token,
                },
            });

            if (
                !config ||
                config.provider !== provider ||
                !config.isActive
            ) {
                return reply.code(404).send({
                    error: "Provider configuration not found",
                });
            }

            // 4. Initialize PayBridge with this project's credentials.
            let projectPaybridge: PayBridgeClient;

            try {
                projectPaybridge = createProjectClient(
                    provider as Provider,
                    config,
                );
            } catch (error) {
                request.log.error(
                    error,
                    "Failed to initialize project webhook client",
                );

                return reply.code(500).send({
                    error: "Provider webhook configuration is incomplete",
                });
            }

            // 5. Verify the webhook signature.
            const isValid = projectPaybridge.verifyWebhookSignature({
                provider: provider as Provider,
                rawBody,
                headers: request.headers as WebhookHeaders,
            });

            if (!isValid) {
                return reply.code(401).send({
                    error: "Invalid webhook signature",
                });
            }

            request.log.info({
                rawBodyIsBuffer: Buffer.isBuffer(rawBody),
                rawBodyType: typeof rawBody,
                rawBodyConstructor: rawBody?.constructor?.name,
                rawBodyLength: rawBody?.length,
                rawBodyPreview: rawBody?.toString("utf8").slice(0, 100),
            }, "PAYSTACK RAW BODY BEFORE SDK");

            // 6. Normalize the verified webhook event.
            const event = projectPaybridge.normaliseWebhookEvent({
                provider: provider as Provider,
                rawBody,
            });
            // 7. Preserve the original provider payload.
            const rawPayload = JSON.parse(
                rawBody.toString("utf8"),
            ) as Prisma.InputJsonValue;

            // 8. Persist event and create matching customer delivery records.
            try {
                const result = await persistWebhookEventAndCreateDeliveries({
                    providerConfigId: config.id,
                    projectId: config.projectId,
                    eventType: event.type,
                    dedupKey: event.dedupKey,
                    rawPayload,
                    normalizedPayload: event as unknown as Prisma.InputJsonValue,
                });

                request.log.info(
                    {
                        eventId: result.eventId,
                        projectId: config.projectId,
                        eventType: event.type,
                        deliveryCount: result.deliveryCount,
                    },
                    "Webhook event persisted and delivery records created",
                );

                return reply.code(200).send({
                    message: "Webhook accepted",
                    deliveriesCreated: result.deliveryCount,
                });

            } catch (error: unknown) {
                if (
                    typeof error === "object" &&
                    error !== null &&
                    "code" in error &&
                    error.code === "P2002"
                ) {
                    return reply.code(200).send({
                        message: "Duplicate event ignored",
                    });
                }

                request.log.error(error, "Failed to persist webhook event");

                throw error;
            }
        }
    )
}

export default webhooksRoutes;
