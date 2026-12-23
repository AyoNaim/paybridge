import { describe, expect, it, vi } from "vitest";

import { FlutterwaveAdapter } from "../../src/providers/flutterwave/flutterwave.adapter.js";
import { PayBridgeError } from "../../src/errors.js";

function mockJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("FlutterwaveAdapter", () => {
  const secretKey = "FLWSECK_TEST-123456";
  const webhookSecretHash = "flw_secret_hash";

  it("exposes expected Flutterwave capabilities", () => {
    const adapter = new FlutterwaveAdapter({ secretKey, webhookSecretHash });

    expect(adapter.provider).toBe("flutterwave");
    expect(adapter.capabilities).toEqual({
      provider: "flutterwave",
      supportsPartialRefunds: true,
      requiresProviderIdForRefund: true,
      supportsVerifyByReference: true,
    });
  });

  it("converts minor units to major units when initialising payment", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      mockJsonResponse({
        status: "success",
        message: "Hosted Link",
        data: {
          link: "https://checkout.flutterwave.com/v3/hosted/pay/xyz",
        },
      }),
    );

    const adapter = new FlutterwaveAdapter({ secretKey, fetch: fetchMock });

    const result = await adapter.initialisePayment({
      reference: "flw_ref_001",
      amountMinor: 50050,
      currency: "NGN",
      customerEmail: "buyer@example.com",
      customerName: "Grace Hopper",
      callbackUrl: "https://example.com/callback",
    });

    const callArgs = fetchMock.mock.calls[0];
    expect(callArgs?.[0]).toBe("https://api.flutterwave.com/v3/payments");
    const sentBody = JSON.parse(String(callArgs?.[1]?.body));
    expect(sentBody.amount).toBe(500.5);
    expect(sentBody.tx_ref).toBe("flw_ref_001");

    expect(result).toMatchObject({
      provider: "flutterwave",
      reference: "flw_ref_001",
      checkoutUrl: "https://checkout.flutterwave.com/v3/hosted/pay/xyz",
    });
  });

  it("verifies by reference when providerTransactionId is omitted", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      mockJsonResponse({
        status: "success",
        message: "Transaction fetched successfully",
        data: {
          id: 288200108,
          tx_ref: "flw_ref_001",
          status: "successful",
          amount: 500.5,
          currency: "NGN",
          app_fee: 7.5,
          payment_type: "card",
          created_at: "2026-06-01T10:00:00.000Z",
          customer: { email: "buyer@example.com" },
        },
      }),
    );

    const adapter = new FlutterwaveAdapter({ secretKey, fetch: fetchMock });
    const result = await adapter.verifyTransaction({ reference: "flw_ref_001" });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.flutterwave.com/v3/transactions/verify_by_reference?tx_ref=flw_ref_001",
      expect.objectContaining({ method: "GET" }),
    );
    expect(result).toMatchObject({
      provider: "flutterwave",
      reference: "flw_ref_001",
      providerTransactionId: "288200108",
      status: "succeeded",
      amountMinor: 50050,
      currency: "NGN",
      feesMinor: 750,
      channel: "card",
      customerEmail: "buyer@example.com",
    });
  });

  it("verifies by ID when providerTransactionId is provided", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      mockJsonResponse({
        status: "success",
        message: "Transaction fetched successfully",
        data: {
          id: 288200108,
          tx_ref: "flw_ref_001",
          status: "failed",
          amount: 100,
          currency: "NGN",
          created_at: "2026-06-01T10:00:00.000Z",
        },
      }),
    );

    const adapter = new FlutterwaveAdapter({ secretKey, fetch: fetchMock });
    const result = await adapter.getTransaction({
      reference: "flw_ref_001",
      providerTransactionId: "288200108",
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.flutterwave.com/v3/transactions/288200108/verify",
      expect.objectContaining({ method: "GET" }),
    );
    expect(result.status).toBe("failed");
    expect(result.amountMinor).toBe(10000);
  });

  it("throws VALIDATION_ERROR when refunding without providerTransactionId", async () => {
    const adapter = new FlutterwaveAdapter({ secretKey });

    await expect(
      adapter.refundTransaction({
        transactionReference: "flw_ref_001",
        amountMinor: 5000,
      }),
    ).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
      provider: "flutterwave",
    });
  });

  it("refunds a transaction and converts amounts between minor and major units", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        mockJsonResponse({
          status: "success",
          message: "Transaction fetched successfully",
          data: {
            id: 288200108,
            tx_ref: "flw_ref_001",
            status: "successful",
            amount: 500,
            currency: "NGN",
            created_at: "2026-06-01T10:00:00.000Z",
          },
        }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse({
          status: "success",
          message: "Transaction refund initiated",
          data: {
            id: 75923,
            tx_id: 288200108,
            flw_ref: "URF_12345",
            amount_refunded: 50,
            status: "completed",
            created_at: "2026-06-02T12:00:00.000Z",
          },
        }),
      );

    const adapter = new FlutterwaveAdapter({ secretKey, fetch: fetchMock });
    const result = await adapter.refundTransaction({
      transactionReference: "flw_ref_001",
      providerTransactionId: "288200108",
      amountMinor: 5000,
    });

    const refundCall = fetchMock.mock.calls[1];
    expect(refundCall?.[0]).toBe(
      "https://api.flutterwave.com/v3/transactions/288200108/refund",
    );
    expect(JSON.parse(String(refundCall?.[1]?.body))).toEqual({ amount: 50 });

    expect(result).toMatchObject({
      provider: "flutterwave",
      providerRefundId: "75923",
      transactionReference: "flw_ref_001",
      status: "succeeded",
      amountMinor: 5000,
      currency: "NGN",
    });
  });

  it("maps non-OK Flutterwave responses to PayBridgeError", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      mockJsonResponse(
        {
          status: "error",
          message: "Invalid authorization key",
          data: null,
        },
        401,
      ),
    );

    const adapter = new FlutterwaveAdapter({ secretKey, fetch: fetchMock });

    await expect(
      adapter.verifyTransaction({ reference: "flw_bad" }),
    ).rejects.toMatchObject({
      code: "PROVIDER_API_ERROR",
      message: "Invalid authorization key",
      provider: "flutterwave",
      httpStatus: 401,
    });
  });

  it("wraps fetch failures in retryable NETWORK_ERROR", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new Error("Request timeout"));

    const adapter = new FlutterwaveAdapter({ secretKey, fetch: fetchMock });

    try {
      await adapter.verifyTransaction({ reference: "flw_net" });
      expect.unreachable("Expected NETWORK_ERROR to be thrown");
    } catch (error) {
      expect(error).toBeInstanceOf(PayBridgeError);
      expect(error).toMatchObject({
        code: "NETWORK_ERROR",
        provider: "flutterwave",
        isRetryable: true,
      });
    }
  });
});
