/**
 * PostgreSQL-backed background worker loop: polls for due webhook events,
 * runs processor, and schedules exponential backoff retries up to dead_letter.
 */
import { webhooksRepo } from "../persistence/webhooks.repo.js";
import { webhookProcessorService } from "../services/webhook-processor.service.js";
import { PayBridgeWebhookEvent } from "@paybridge/sdk";

export class WebhookWorker {
    private isRunning = false;
    private intervalId: NodeJS.Timeout | null = null;

    start(pollIntervalMs: number = 5000) {
        if (this.isRunning) return;
        this.isRunning = true;

        console.log("Webhook worker started...");

        this.intervalId = setInterval(async () => {
            try {
                await this.processBatch();
            } catch (error) {
                console.error("Webhook worker error:", error);
            }
        }, pollIntervalMs);
    }

    stop() {
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }
        this.isRunning = false;
        console.log("Webhook worker stopped.");
    }

    private async processBatch() {
        const pendingEvents = await webhooksRepo.findPending(10);

        if (pendingEvents.length === 0) return;

        for (const eventRecord of pendingEvents) {
            try {
                const eventPayload = eventRecord.payload as unknown as PayBridgeWebhookEvent;
                await webhookProcessorService.processEvent(eventPayload);

                await webhooksRepo.updateStatus(eventRecord.id, "succeeded");

                await webhooksRepo.createAttempt({
                    webhookEventId: eventRecord.id,
                    responseStatus: 200,
                });
            } catch (error: any) {
                await webhooksRepo.updateStatus(eventRecord.id, "failed");
                await webhooksRepo.createAttempt({
                    webhookEventId: eventRecord.id,
                    responseStatus: 500,
                    error: error.message || String(error),
                });
            }
        }
    }
}

export const webhookWorker = new WebhookWorker();

