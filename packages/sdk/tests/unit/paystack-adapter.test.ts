import { describe, expect, it, vi } from "vitest";

import { PaystackAdapter } from "../../src/providers/paystack/paystack.adapter.js";
import { PayBridgeError } from "../../src/errors.js";

function mockJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("PaystackAdapter", () => {
  const secretKey = "sk_test_123456";

  it("exposes expected Paystack capabilities", () => {
    const adapter = new PaystackAdapter({ secretKey });

    expect(adapter.provider).toBe("paystack");
    expect(adapter.capabilities).toEqual({
      provider: "paystack",
      supportsPartialRefunds: true,
      requiresProviderIdForRefund: false,
      supportsVerifyByReference: true,
    });
  });

  it("initialises a payment and maps response fields", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      mockJsonResponse({
        status: true,
        message: "Authorization URL created",
        data: {
          authorization_url: "https://checkout.paystack.com/abc123",
          access_code: "abc123",
          reference: "ref_001",
        },
      }),
    );

    const adapter = new PaystackAdapter({ secretKey, fetch: fetchMock });

    const result = await adapter.initialisePayment({
      reference: "ref_001",
      amountMinor: 50000,
      currency: "NGN",
      customerEmail: "buyer@example.com",
      customerName: "Ada Lovelace",
      callbackUrl: "https://example.com/callback",
      metadata: { orderId: "ord_1" },
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.paystack.co/transaction/initialize",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: `Bearer ${secretKey}`,
        }),
      }),
    );
    expect(result).toMatchObject({
      provider: "paystack",
      reference: "ref_001",
      checkoutUrl: "https://checkout.paystack.com/abc123",
      accessCode: "abc123",
    });
  });

  it("verifies a succeeded transaction and maps optional fields", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      mockJsonResponse({
        status: true,
        message: "Verification successful",
        data: {
          id: 412356789,
          status: "success",
          reference: "ref_001",
          amount: 50000,
          currency: "NGN",
          fees: 750,
          channel: "card",
          paid_at: "2026-06-01T10:00:00.000Z",
          customer: { email: "buyer@example.com" },
          metadata: { orderId: "ord_1" },
        },
      }),
    );

    const adapter = new PaystackAdapter({ secretKey, fetch: fetchMock });
    const result = await adapter.verifyTransaction({ reference: "ref_001" });

    expect(result).toMatchObject({
      provider: "paystack",
      reference: "ref_001",
      providerTransactionId: "412356789",
      status: "succeeded",
      amountMinor: 50000,
      currency: "NGN",
      feesMinor: 750,
      channel: "card",
      customerEmail: "buyer@example.com",
      paidAt: "2026-06-01T10:00:00.000Z",
    });
  });

  it("returns failed status instead of throwing when HTTP is 200", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      mockJsonResponse({
        status: true,
        message: "Verification successful",
        data: {
          id: 412356790,
          status: "failed",
          reference: "ref_002",
          amount: 20000,
          currency: "NGN",
          fees: null,
          channel: null,
          paid_at: null,
          customer: { email: "buyer@example.com" },
        },
      }),
    );

    const adapter = new PaystackAdapter({ secretKey, fetch: fetchMock });
    const result = await adapter.getTransaction({ reference: "ref_002" });

    expect(result.status).toBe("failed");
    expect(result.providerTransactionId).toBe("412356790");
    expect(result.feesMinor).toBeUndefined();
  });

  it("initiates a partial refund and maps refund status", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      mockJsonResponse({
        status: true,
        message: "Refund has been queued for processing",
        data: {
          id: 998877,
          transaction: 412356789,
          amount: 10000,
          currency: "NGN",
          status: "processed",
          customer_note: "Partial return",
          created_at: "2026-06-02T12:00:00.000Z",
        },
      }),
    );

    const adapter = new PaystackAdapter({ secretKey, fetch: fetchMock });
    const result = await adapter.refundTransaction({
      transactionReference: "ref_001",
      amountMinor: 10000,
      reason: "Partial return",
    });

    expect(result).toMatchObject({
      provider: "paystack",
      providerRefundId: "998877",
      transactionReference: "ref_001",
      status: "succeeded",
      amountMinor: 10000,
      currency: "NGN",
      reason: "Partial return",
    });
  });

  it("maps non-OK Paystack error responses to PayBridgeError", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      mockJsonResponse(
        {
          status: false,
          message: "Invalid key",
          type: "validation_error",
          code: "invalid_key",
        },
        401,
      ),
    );

    const adapter = new PaystackAdapter({ secretKey, fetch: fetchMock });

    await expect(
      adapter.verifyTransaction({ reference: "ref_bad" }),
    ).rejects.toMatchObject({
      name: "PayBridgeError",
      code: "PROVIDER_API_ERROR",
      message: "Invalid key",
      provider: "paystack",
      httpStatus: 401,
    });
  });

  it("wraps fetch failures in retryable NETWORK_ERROR", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new Error("Connection refused"));

    const adapter = new PaystackAdapter({ secretKey, fetch: fetchMock });

    try {
      await adapter.verifyTransaction({ reference: "ref_net" });
      expect.unreachable("Expected NETWORK_ERROR to be thrown");
    } catch (error) {
      expect(error).toBeInstanceOf(PayBridgeError);
      expect(error).toMatchObject({
        code: "NETWORK_ERROR",
        provider: "paystack",
        isRetryable: true,
      });
    }
  });
});
