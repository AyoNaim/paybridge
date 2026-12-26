import prisma from "../persistence/db.js";
import { webhookProcessorService } from "./webhook-processor.service.js";
import { PayBridgeWebhookEvent } from "@paybridge/sdk";

export class ReplayService {
    async replayEvent(eventId: string, projectId?: string): Promise<void> {
        const where: { id: string; projectId?: string } = { id: eventId };
        if (projectId !== undefined) {
            where.projectId = projectId;
        }

        const webhookEvent = await prisma.webhookEvent.findFirst({
            where,
        });

        if (!webhookEvent) {
            throw new Error(`Webhook event with ID ${eventId} not found.`);
        }

        // Set status to pending while attempting replay
        await prisma.webhookEvent.update({
            where: { id: eventId },
            data: { status: "pending" },
        });

        try {
            // Re-run the processor on the stored payload
            await webhookProcessorService.processEvent(webhookEvent.payload as unknown as PayBridgeWebhookEvent, projectId);

            // Mark event as succeeded upon successful replay
            await prisma.webhookEvent.update({
                where: { id: eventId },
                data: { status: "succeeded" },
            });

            // Record successful attempt audit trail
            await prisma.webhookAttempt.create({
                data: {
                    webhookEventId: eventId,
                    attemptNumber: 1,
                    responseStatus: 200,
                },
            });
        } catch (error: any) {
            // Mark event as failed if replay throws an error
            await prisma.webhookEvent.update({
                where: { id: eventId },
                data: { status: "failed" },
            });

            // Record failed attempt audit trail
            await prisma.webhookAttempt.create({
                data: {
                    webhookEventId: eventId,
                    attemptNumber: 2,
                    responseStatus: 500,
                    error: error.message || String(error),
                },
            });

            throw error;
        }
    }
}
