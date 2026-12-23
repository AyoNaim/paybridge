import type { Prisma } from "@prisma/client";
import prisma from "./db.js";

import type {
    InitialisePaymentInput,
    TransactionStatus,
    RefundResult,
} from "@paybridge/sdk";

/**
 * Records a new transaction in the database.
 */
async function create(data: InitialisePaymentInput) {
    return prisma.transaction.create({
        data: {
            reference: data.reference,
            provider: data.provider,
            amountMinor: data.amountMinor,
            currency: data.currency,
            customerEmail: data.customerEmail,
            customerName: data.customerName ?? null,
            ...(data.metadata !== undefined && {
                metadata: data.metadata as Prisma.InputJsonValue,
            }),
            status: "pending",
        },
    });
}

/**
 * Finds a transaction by its unique reference.
 */
async function findByReference(reference: string) {
    return prisma.transaction.findUnique({
        where: { reference },
        include: { refunds: true },
    });
}

/**
 * Updates a transaction's status and provider transaction ID.
 */
async function updateStatus(
    reference: string,
    status: TransactionStatus,
    providerTransactionId?: string,
) {
    return prisma.transaction.update({
        where: { reference },
        data: {
            status,
            ...(providerTransactionId !== undefined && {
                providerTransactionId,
            }),
            ...(status === "succeeded" && {
                paidAt: new Date(),
            }),
        },
    });
}

/**
 * Records a refund against an existing transaction.
 */
async function createRefund(
    data: Pick<
        RefundResult,
        "providerRefundId" | "amountMinor" | "status"
    > & {
        transactionReference: string;
        reason?: string | undefined;
    },
) {
    const transaction = await prisma.transaction.findUnique({
        where: {
            reference: data.transactionReference,
        },
    });

    if (!transaction) {
        throw new Error(
            `Transaction with reference ${data.transactionReference} not found`,
        );
    }

    return prisma.refund.create({
        data: {
            providerRefundId: data.providerRefundId,
            amountMinor: data.amountMinor,
            status: data.status,
            ...(data.reason !== undefined && { reason: data.reason }),
            transactionId: transaction.id,
        },
    });
}

export const transactionsRepo = {
    create,
    findByReference,
    updateStatus,
    createRefund,
};
