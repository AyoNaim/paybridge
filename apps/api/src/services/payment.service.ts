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
import { findProviderConfigByProvider } from "../persistence/provider-config.repo.js";
import prisma from "../persistence/db.js";

/**
 * PaymentService handles the high-level logic of moving money.
 * It coordinates between the SDK (talking to providers) and the Repo (saving to DB).
 */
export class PaymentService {
    constructor(
        private readonly transactionsRepository: typeof transactionsRepo = transactionsRepo,
        private readonly sdk: PayBridgeClient = paybridge
    ) { }

    async initialisePayment(input: InitialisePaymentInput & { projectId?: string }): Promise<InitialisePaymentResult> {
        await this.transactionsRepository.create(input);
        const result = await this.sdk.initialisePayment(input);
        return result;
    }

    async verifyTransaction(input: VerifyTransactionInput & { projectId?: string }): Promise<TransactionResult> {
        const result = await this.sdk.verifyTransaction(input);

        if (input.projectId !== undefined) {
            await this.transactionsRepository.updateStatus(
                result.reference,
                result.status,
                result.providerTransactionId,
                input.projectId,
            );
        } else {
            await this.transactionsRepository.updateStatus(
                result.reference,
                result.status,
                result.providerTransactionId,
            );
        }

        return result;
    }

    async getTransaction(input: VerifyTransactionInput): Promise<TransactionResult> {
        return this.sdk.getTransaction(input);
    }

    async refundTransaction(input: RefundTransactionInput & { projectId?: string }): Promise<RefundResult> {
        const tx = await this.transactionsRepository.findByReference(
            input.transactionReference,
            input.projectId,
        );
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
            ...(input.reason !== undefined && { reason: input.reason }),
            ...(input.projectId !== undefined && { projectId: input.projectId }),
        });

        return result;
    }

    async assertProjectOwnership(projectId: string, userId: string | null): Promise<boolean> {
        if (!userId) return false;

        const project = await prisma.project.findFirst({
            where: { id: projectId, userId, archivedAt: null },
            select: { id: true },
        });

        return Boolean(project);
    }
}

export const paymentService = new PaymentService();
