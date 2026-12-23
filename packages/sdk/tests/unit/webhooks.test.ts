import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";

import {
  normaliseWebhookEvent,
  verifySignature,
} from "../../src/webhooks.js";

describe("webhook verification and normalisation", () => {
  describe("Paystack webhooks", () => {
    const secret = "sk_test_webhook_secret";

    it("accepts a valid HMAC-SHA512 signature", () => {
      const rawBody = JSON.stringify({ event: "charge.success", data: { id: 1 } });
      const signature = createHmac("sha512", secret)
        .update(rawBody)
        .digest("hex");

      expect(
        verifySignature(
          {
            provider: "paystack",
            rawBody,
            headers: { "x-paystack-signature": signature },
          },
          secret,
        ),
      ).toBe(true);
    });

    it("rejects tampered body or missing signature header", () => {
      const rawBody = JSON.stringify({ event: "charge.success", data: { id: 1 } });
      const signature = createHmac("sha512", secret)
        .update(rawBody)
        .digest("hex");

      expect(
        verifySignature(
          {
            provider: "paystack",
            rawBody: JSON.stringify({ event: "charge.success", data: { id: 2 } }),
            headers: { "x-paystack-signature": signature },
          },
          secret,
        ),
      ).toBe(false);

      expect(
        verifySignature(
          { provider: "paystack", rawBody, headers: {} },
          secret,
        ),
      ).toBe(false);
    });

    it("normalises charge.success events", () => {
      const rawBody = JSON.stringify({
        event: "charge.success",
        data: {
          id: 3029161030,
          status: "success",
          reference: "ref_123",
          amount: 50000,
          currency: "NGN",
          paid_at: "2026-06-01T10:00:00.000Z",
          customer: { email: "buyer@example.com" },
        },
      });

      const event = normaliseWebhookEvent({ provider: "paystack", rawBody });

      expect(event).toMatchObject({
        type: "payment.succeeded",
        provider: "paystack",
        dedupKey: "paystack_charge_3029161030",
        rawEventType: "charge.success",
        reference: "ref_123",
        providerTransactionId: "3029161030",
        amountMinor: 50000,
        currency: "NGN",
        customerEmail: "buyer@example.com",
      });
    });

    it("normalises refund.processed and refund.failed events", () => {
      const processedBody = JSON.stringify({
        event: "refund.processed",
        data: {
          id: 555,
          transaction: 3029161030,
          transaction_reference: "ref_123",
          status: "processed",
          amount: 10000,
          currency: "NGN",
          created_at: "2026-06-02T10:00:00.000Z",
        },
      });

      expect(
        normaliseWebhookEvent({ provider: "paystack", rawBody: processedBody }),
      ).toMatchObject({
        type: "refund.updated",
        provider: "paystack",
        providerRefundId: "555",
        transactionReference: "ref_123",
        status: "succeeded",
        amountMinor: 10000,
        currency: "NGN",
      });

      const failedBody = JSON.stringify({
        event: "refund.failed",
        data: {
          id: 556,
          transaction: 3029161030,
          status: "failed",
          amount: 10000,
          currency: "NGN",
        },
      });

      expect(
        normaliseWebhookEvent({ provider: "paystack", rawBody: failedBody }),
      ).toMatchObject({
        type: "refund.updated",
        status: "failed",
      });
    });

    it("returns provider.unmapped for unsupported Paystack events", () => {
      const rawBody = JSON.stringify({
        event: "transfer.success",
        data: { id: 99 },
      });

      const event = normaliseWebhookEvent({ provider: "paystack", rawBody });

      expect(event.type).toBe("provider.unmapped");
      expect(event.rawEventType).toBe("transfer.success");
    });
  });

  describe("Flutterwave webhooks", () => {
    const secretHash = "flw_secret_hash_123";

    it("verifies matching verif-hash header and rejects mismatches", () => {
      const rawBody = JSON.stringify({ event: "charge.completed", data: {} });

      expect(
        verifySignature(
          {
            provider: "flutterwave",
            rawBody,
            headers: { "verif-hash": secretHash },
          },
          secretHash,
        ),
      ).toBe(true);

      expect(
        verifySignature(
          {
            provider: "flutterwave",
            rawBody,
            headers: { "verif-hash": "wrong_hash" },
          },
          secretHash,
        ),
      ).toBe(false);

      expect(
        verifySignature(
          { provider: "flutterwave", rawBody, headers: {} },
          secretHash,
        ),
      ).toBe(false);
    });

    it("normalises charge.completed events and converts major to minor units", () => {
      const rawBody = JSON.stringify({
        event: "charge.completed",
        data: {
          id: 285959875,
          tx_ref: "flw_tx_001",
          amount: 250.5,
          currency: "NGN",
          status: "successful",
          created_at: "2026-06-01T10:00:00.000Z",
          customer: { email: "buyer@example.com" },
        },
      });

      const event = normaliseWebhookEvent({ provider: "flutterwave", rawBody });

      expect(event).toMatchObject({
        type: "payment.succeeded",
        provider: "flutterwave",
        dedupKey: "flutterwave_charge_285959875",
        reference: "flw_tx_001",
        providerTransactionId: "285959875",
        amountMinor: 25050,
        currency: "NGN",
        customerEmail: "buyer@example.com",
      });
    });

    it("normalises refund.completed events", () => {
      const rawBody = JSON.stringify({
        event: "refund.completed",
        data: {
          id: 75923,
          flw_ref: "URF_123",
          amount_refunded: 50,
          currency: "NGN",
          status: "completed",
          created_at: "2026-06-02T10:00:00.000Z",
        },
      });

      const event = normaliseWebhookEvent({ provider: "flutterwave", rawBody });

      expect(event).toMatchObject({
        type: "refund.updated",
        provider: "flutterwave",
        providerRefundId: "75923",
        transactionReference: "URF_123",
        status: "succeeded",
        amountMinor: 5000,
        currency: "NGN",
      });
    });

    it("returns provider.unmapped for unsupported Flutterwave events", () => {
      const rawBody = JSON.stringify({
        event: "transfer.completed",
        data: { id: 10 },
      });

      const event = normaliseWebhookEvent({ provider: "flutterwave", rawBody });

      expect(event.type).toBe("provider.unmapped");
      expect(event.rawEventType).toBe("transfer.completed");
    });
  });
});
