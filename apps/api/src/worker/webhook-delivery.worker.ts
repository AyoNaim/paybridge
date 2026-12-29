import { webhookDeliveryProcessor } from "../services/webhook-delivery-processor.service.js";

export class WebhookDeliveryWorker {
    private isRunning = false;
    private isProcessing = false;
    private intervalId: NodeJS.Timeout | null = null;

    start(pollIntervalMs = 3000) {
        if (this.isRunning) return;

        this.isRunning = true;

        console.log("Webhook delivery worker started...");

        // Process immediately instead of waiting for the first interval.
        void this.processBatch();

        this.intervalId = setInterval(() => {
            void this.processBatch();
        }, pollIntervalMs);
    }

    stop() {
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }

        this.isRunning = false;

        console.log("Webhook delivery worker stopped.");
    }

    private async processBatch() {
        // Prevent overlapping batches within this worker instance.
        if (this.isProcessing || !this.isRunning) return;

        this.isProcessing = true;

        try {
            await webhookDeliveryProcessor.processBatch(10);
        } catch (error) {
            console.error("Webhook delivery worker error:", error);
        } finally {
            this.isProcessing = false;
        }
    }
}

export const webhookDeliveryWorker = new WebhookDeliveryWorker();