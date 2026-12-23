import { describe, expect, it, vi } from "vitest";
import { PayBridgeError, type PayBridgeClient } from "@paybridge/sdk";

vi.mock("../../src/config/sdk.js", () => ({
  paybridge: {},
}));

vi.mock("../../src/persistence/db.js", () => ({
  default: {},
}));

import { PaymentService } from "../../src/services/payment.service.js";
import type { transactionsRepo } from "../../src/persistence/transactions.repo.js";

function createTestSetup() {
  const repo = {
    create: vi.fn(),
    findByReference: vi.fn(),
    updateStatus: vi.fn(),
    createRefund: vi.fn(),
  } as unknown as typeof transactionsRepo;

  const sdk = {
    initialisePayment: vi.fn(),
    verifyTransaction: vi.fn(),
    getTransaction: vi.fn(),
    refundTransaction: vi.fn(),
  } as unknown as PayBridgeClient;

  const service = new PaymentService(repo, sdk);
  return { repo, sdk, service };
}

describe("PaymentService lifecycle", () => {
  it("records a pending transaction before calling SDK on initialisePayment", async () => {
    const { repo, sdk, service } = createTestSetup();
    const callOrder: string[] = [];

    vi.mocked(repo.create).mockImplementation(async () => {
      callOrder.push("repo.create");
      return { id: "tx_1" } as never;
    });

    vi.mocked(sdk.initialisePayment).mockImplementation(async () => {
      callOrder.push("sdk.initialisePayment");
      return {
        provider: "paystack",
        reference: "ref_001",
        checkoutUrl: "https://checkout.paystack.com/xyz",
        raw: {},
      };
    });

    const result = await service.initialisePayment({
      provider: "paystack",
      reference: "ref_001",
      amountMinor: 50000,
      currency: "NGN",
      customerEmail: "buyer@example.com",
    });

    expect(callOrder).toEqual(["repo.create", "sdk.initialisePayment"]);
    expect(result.checkoutUrl).toBe("https://checkout.paystack.com/xyz");
  });

  it("verifies transaction with SDK and updates status in repository", async () => {
    const { repo, sdk, service } = createTestSetup();

    vi.mocked(sdk.verifyTransaction).mockResolvedValue({
      provider: "paystack",
      reference: "ref_001",
      providerTransactionId: "412356789",
      status: "succeeded",
      amountMinor: 50000,
      currency: "NGN",
      raw: {},
    });
    vi.mocked(repo.updateStatus).mockResolvedValue({ id: "tx_1" } as never);

    const result = await service.verifyTransaction({
      provider: "paystack",
      reference: "ref_001",
    });

    expect(result.status).toBe("succeeded");
    expect(repo.updateStatus).toHaveBeenCalledWith(
      "ref_001",
      "succeeded",
      "412356789",
    );
  });

  it("delegates getTransaction directly to SDK", async () => {
    const { sdk, service } = createTestSetup();

    vi.mocked(sdk.getTransaction).mockResolvedValue({
      provider: "flutterwave",
      reference: "flw_001",
      providerTransactionId: "288200108",
      status: "pending",
      amountMinor: 25000,
      currency: "NGN",
      raw: {},
    });

    const result = await service.getTransaction({
      provider: "flutterwave",
      reference: "flw_001",
    });

    expect(result.providerTransactionId).toBe("288200108");
  });

  it("throws TRANSACTION_NOT_FOUND when refunding a missing transaction", async () => {
    const { repo, sdk, service } = createTestSetup();
    vi.mocked(repo.findByReference).mockResolvedValue(null);

    try {
      await service.refundTransaction({
        provider: "paystack",
        transactionReference: "missing_ref",
        amountMinor: 5000,
      });
      expect.unreachable("Expected TRANSACTION_NOT_FOUND error");
    } catch (error) {
      expect(error).toBeInstanceOf(PayBridgeError);
      expect(error).toMatchObject({
        code: "TRANSACTION_NOT_FOUND",
      });
    }

    expect(sdk.refundTransaction).not.toHaveBeenCalled();
    expect(repo.createRefund).not.toHaveBeenCalled();
  });

  it("refunds an existing transaction and records the refund in repository", async () => {
    const { repo, sdk, service } = createTestSetup();

    vi.mocked(repo.findByReference).mockResolvedValue({
      id: "tx_1",
      reference: "ref_001",
    } as never);
    vi.mocked(sdk.refundTransaction).mockResolvedValue({
      provider: "paystack",
      providerRefundId: "refd_123",
      transactionReference: "ref_001",
      status: "succeeded",
      amountMinor: 10000,
      currency: "NGN",
      raw: {},
    });
    vi.mocked(repo.createRefund).mockResolvedValue({ id: "r_1" } as never);

    const result = await service.refundTransaction({
      provider: "paystack",
      transactionReference: "ref_001",
      amountMinor: 10000,
      reason: "Customer requested refund",
    });

    expect(result.providerRefundId).toBe("refd_123");
    expect(repo.createRefund).toHaveBeenCalledWith({
      transactionReference: "ref_001",
      providerRefundId: "refd_123",
      amountMinor: 10000,
      status: "succeeded",
      reason: "Customer requested refund",
    });
  });
});
