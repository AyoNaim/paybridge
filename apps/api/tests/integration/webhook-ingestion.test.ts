import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../src/config/sdk.js", () => ({
  paybridge: {
    verifyWebhookSignature: vi.fn(),
    normaliseWebhookEvent: vi.fn(),
  },
}));

vi.mock("../../src/persistence/db.js", () => ({
  default: {
    webhookEvent: {
      create: vi.fn(),
    },
    providerConfig: {
      findFirst: vi.fn(),
    },
  },
}));

import { paybridge } from "../../src/config/sdk.js";
import prisma from "../../src/persistence/db.js";
import { webhookIngestionService } from "../../src/services/webhook-ingestion.service.js";

describe("WebhookIngestionService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.providerConfig.findFirst).mockResolvedValue({
      id: "pc_1",
      projectId: "proj_1",
      provider: "paystack",
      isActive: true,
    } as never);
  });

  it("verifies signature, normalises, and persists a Paystack webhook", async () => {
    const normalisedEvent = {
      type: "payment.succeeded" as const,
      provider: "paystack" as const,
      dedupKey: "paystack_charge_101",
      rawEventType: "charge.success",
      occurredAt: "2026-06-01T10:00:00.000Z",
      reference: "ref_101",
      providerTransactionId: "101",
      amountMinor: 50000,
      currency: "NGN",
      raw: {},
    };

    vi.mocked(paybridge.verifyWebhookSignature).mockReturnValue(true);
    vi.mocked(paybridge.normaliseWebhookEvent).mockReturnValue(normalisedEvent);
    vi.mocked(prisma.webhookEvent.create).mockResolvedValue({
      id: "evt_101",
    } as never);

    await webhookIngestionService.ingest({
      provider: "paystack",
      rawBody: JSON.stringify({ event: "charge.success", data: { id: 101 } }),
      signature: "valid_sig",
    });

    expect(paybridge.verifyWebhookSignature).toHaveBeenCalledWith({
      provider: "paystack",
      rawBody: expect.any(String),
      headers: { "x-paystack-signature": "valid_sig" },
    });
    expect(prisma.webhookEvent.create).toHaveBeenCalledWith({
      data: {
        providerConfigId: "pc_1",
        eventType: "payment.succeeded",
        payload: normalisedEvent,
        dedupKey: "paystack_charge_101",
        status: "pending",
      },
    });
  });

  it("maps Flutterwave signature to verif-hash header", async () => {
    const normalisedEvent = {
      type: "payment.succeeded" as const,
      provider: "flutterwave" as const,
      dedupKey: "flutterwave_charge_202",
      rawEventType: "charge.completed",
      occurredAt: "2026-06-01T10:00:00.000Z",
      reference: "flw_202",
      providerTransactionId: "202",
      amountMinor: 25000,
      currency: "NGN",
      raw: {},
    };

    vi.mocked(paybridge.verifyWebhookSignature).mockReturnValue(true);
    vi.mocked(paybridge.normaliseWebhookEvent).mockReturnValue(normalisedEvent);
    vi.mocked(prisma.webhookEvent.create).mockResolvedValue({
      id: "evt_202",
    } as never);

    await webhookIngestionService.ingest({
      provider: "flutterwave",
      rawBody: JSON.stringify({ event: "charge.completed", data: { id: 202 } }),
      signature: "flw_hash",
    });

    expect(paybridge.verifyWebhookSignature).toHaveBeenCalledWith({
      provider: "flutterwave",
      rawBody: expect.any(String),
      headers: { "verif-hash": "flw_hash" },
    });
  });

  it("rejects invalid signatures without writing to the database", async () => {
    vi.mocked(paybridge.verifyWebhookSignature).mockReturnValue(false);

    await expect(
      webhookIngestionService.ingest({
        provider: "paystack",
        rawBody: "{}",
        signature: "bad_sig",
      }),
    ).rejects.toThrow("Invalid webhook signature for provider: paystack");

    expect(paybridge.normaliseWebhookEvent).not.toHaveBeenCalled();
    expect(prisma.webhookEvent.create).not.toHaveBeenCalled();
  });

  it("ignores duplicate events when Prisma throws P2002", async () => {
    vi.mocked(paybridge.verifyWebhookSignature).mockReturnValue(true);
    vi.mocked(paybridge.normaliseWebhookEvent).mockReturnValue({
      type: "provider.unmapped",
      provider: "paystack",
      dedupKey: "dup_key_1",
      rawEventType: "unknown.event",
      occurredAt: "2026-06-01T10:00:00.000Z",
      raw: {},
    });
    vi.mocked(prisma.webhookEvent.create).mockRejectedValue({
      code: "P2002",
    });

    await expect(
      webhookIngestionService.ingest({
        provider: "paystack",
        rawBody: "{}",
        signature: "valid_sig",
      }),
    ).resolves.toBeUndefined();
  });

  it("re-throws unexpected database errors", async () => {
    vi.mocked(paybridge.verifyWebhookSignature).mockReturnValue(true);
    vi.mocked(paybridge.normaliseWebhookEvent).mockReturnValue({
      type: "provider.unmapped",
      provider: "paystack",
      dedupKey: "err_key_1",
      rawEventType: "unknown.event",
      occurredAt: "2026-06-01T10:00:00.000Z",
      raw: {},
    });
    vi.mocked(prisma.webhookEvent.create).mockRejectedValue(
      new Error("DB connection lost"),
    );

    await expect(
      webhookIngestionService.ingest({
        provider: "paystack",
        rawBody: "{}",
        signature: "valid_sig",
      }),
    ).rejects.toThrow("DB connection lost");
  });
});
