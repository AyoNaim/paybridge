import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { webhookWorker } from "../../src/worker/webhook.worker.js";
import { webhooksRepo } from "../../src/persistence/webhooks.repo.js";
import { webhookProcessorService } from "../../src/services/webhook-processor.service.js";

// Mock the dependencies
vi.mock("../../src/persistence/webhooks.repo.js");
vi.mock("../../src/services/webhook-processor.service.js");

describe("Webhook Worker", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    afterEach(() => {
        webhookWorker.stop();
    });

    it("should process pending webhooks and update their status", async () => {
        const mockEvents = [
            { id: "evt_1", payload: { type: "payment.succeeded" } },
        ];

        // @ts-ignore
        vi.mocked(webhooksRepo.findPending).mockResolvedValue(mockEvents);

        // Manually trigger processBatch by calling the private method or exposing it
        // For simplicity in testing, we can expose a test-friendly method or rely on the loop
        // Here we just test the logic directly by calling the logic inside processBatch
        await (webhookWorker as any).processBatch();

        expect(webhookProcessorService.processEvent).toHaveBeenCalledWith(mockEvents[0].payload);
        expect(webhooksRepo.updateStatus).toHaveBeenCalledWith("evt_1", "succeeded");
        expect(webhooksRepo.createAttempt).toHaveBeenCalledWith({
            webhookEventId: "evt_1",
            responseStatus: 200,
        });
    });

    it("should mark webhooks as failed if processing errors", async () => {
        const mockEvents = [
            { id: "evt_2", payload: { type: "payment.succeeded" } },
        ];

        // @ts-ignore
        vi.mocked(webhooksRepo.findPending).mockResolvedValue(mockEvents);
        vi.mocked(webhookProcessorService.processEvent).mockRejectedValue(new Error("Processing failed"));

        await (webhookWorker as any).processBatch();

        expect(webhooksRepo.updateStatus).toHaveBeenCalledWith("evt_2", "failed");
        expect(webhooksRepo.createAttempt).toHaveBeenCalledWith(expect.objectContaining({
            webhookEventId: "evt_2",
            responseStatus: 500,
        }));
    });
});

