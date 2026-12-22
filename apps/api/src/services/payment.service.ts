import {
    InitialisePaymentInput,
    InitialisePaymentResult,
    TransactionResult,
    RefundTransactionInput,
    RefundResult,
    VerifyTransactionInput,
    PayBridgeError,
    PayBridgeClient
} from "@paybridge/sdk";
import { paybridge } from "../config/sdk.js";
import { transactionsRepo } from "../persistence/transactions.repo.js";

/**
 * PaymentService handles the high-level logic of moving money.
 * It coordinates between the SDK (talking to providers) and the Repo (saving to DB).
 */
export class PaymentService {
    constructor(
        private readonly transactionsRepository: typeof transactionsRepo = transactionsRepo,
        private readonly sdk: PayBridgeClient = paybridge
    ) { }

    async initialisePayment(input: InitialisePaymentInput): Promise<InitialisePaymentResult> {
        await this.transactionsRepository.create({
            reference: input.reference,
            provider: input.provider,
            amountMinor: input.amountMinor,
            currency: input.currency,
            customerEmail: input.customerEmail,
            customerName: input.customerName,
            metadata: input.metadata,
        });
        const result = await this.sdk.initialisePayment(input);
        return result;
    }

    async verifyTransaction(input: VerifyTransactionInput): Promise<TransactionResult> {
        const result = await this.sdk.verifyTransaction(input);

        await this.transactionsRepository.updateStatus(
            result.reference,
            result.status,
            result.providerTransactionId
        );

        return result;
    }

    async getTransaction(input: VerifyTransactionInput): Promise<TransactionResult> {
        return this.sdk.getTransaction(input);
    }

    async refundTransaction(input: RefundTransactionInput): Promise<RefundResult> {
        const tx = await this.transactionsRepository.findByReference(input.transactionReference);
        if (!tx) {
            throw new PayBridgeError({
                code: "TRANSACTION_NOT_FOUND",
                message: `Cannot refund: Transaction ${input.transactionReference} not found.`
            });
        }

        const result = await this.sdk.refundTransaction(input);

        await this.transactionsRepository.createRefund({
            transactionReference: input.transactionReference,
            providerRefundId: result.providerRefundId,
            amountMinor: result.amountMinor,
            status: result.status,
            ...(input.reason !== undefined && { reason: input.reason })
        });

        return result;
    }
}

export const paymentService = new PaymentService();
