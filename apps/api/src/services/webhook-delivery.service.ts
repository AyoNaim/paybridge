
import type { Prisma } from "@prisma/client";
import prisma from "../persistence/db.js";

interface PersistWebhookEventInput {
    providerConfigId: string;
    projectId: string;
    eventType: string;
    dedupKey: string;
    rawPayload: Prisma.InputJsonValue;
    normalizedPayload: Prisma.InputJsonValue;
}

export async function persistWebhookEventAndCreateDeliveries(
    input: PersistWebhookEventInput,
) {
    return prisma.$transaction(async (tx) => {
        // 1. Persist the verified, normalized provider event.
        const webhookEvent = await tx.webhookEvent.create({
            data: {
                providerConfigId: input.providerConfigId,
                eventType: input.eventType,
                payload: input.rawPayload,
                normalizedPayload: input.normalizedPayload,
                dedupKey: input.dedupKey,
                status: "pending",
            },
        });

        // 2. Find active customer endpoints belonging to this project.
        const endpoints = await tx.webhookEndpoint.findMany({
            where: {
                projectId: input.projectId,
                isActive: true,
            },
            select: {
                id: true,
                events: true,
            },
        });

        // 3. Match subscriptions.
        // Empty events array means subscribe to every event.
        const matchingEndpoints = endpoints.filter((endpoint) => {
            return (
                endpoint.events.length === 0 ||
                endpoint.events.includes(input.eventType)
            );
        });

        // 4. Create one pending delivery for every matching endpoint.
        if (matchingEndpoints.length > 0) {
            await tx.webhookDelivery.createMany({
                data: matchingEndpoints.map((endpoint) => ({
                    webhookEventId: webhookEvent.id,
                    webhookEndpointId: endpoint.id,
                    status: "pending",
                    attemptCount: 0,
                })),
            });
        }

        return {
            eventId: webhookEvent.id,
            deliveryCount: matchingEndpoints.length,
        };
    });
}
