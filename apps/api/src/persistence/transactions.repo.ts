import type { Prisma } from "@prisma/client";
import prisma from "./db.js";
import { findProviderConfigByProvider } from "./provider-config.repo.js";

import type {
    InitialisePaymentInput,
    TransactionStatus,
    RefundResult,
} from "@paybridge/sdk";

async function resolveProviderConfig(provider: string, projectId?: string) {
    const pc = await findProviderConfigByProvider(provider, projectId);
    if (!pc) throw new Error(`No active provider config for ${provider}`);
    return pc;
}

async function create(data: InitialisePaymentInput & { projectId?: string }) {
    const pc = await resolveProviderConfig(data.provider, data.projectId);
    return prisma.transaction.create({
        data: {
            projectId: data.projectId ?? pc.projectId,
            provider: data.provider,
            providerConfigId: pc.id,
            reference: data.reference,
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

async function findByReference(reference: string, projectId?: string) {
    const where: Prisma.TransactionWhereInput = { reference };
    if (projectId !== undefined) {
        where.projectId = projectId;
    }
    return prisma.transaction.findFirst({
        where,
        include: { refunds: true },
    });
}

async function updateStatus(
    reference: string,
    status: TransactionStatus,
    providerTransactionId?: string,
    projectId?: string,
) {
    const where: Prisma.TransactionWhereInput = { reference };
    if (projectId !== undefined) {
        where.projectId = projectId;
    }
    const tx = await prisma.transaction.findFirst({ where });
    if (!tx) throw new Error(`Transaction with reference ${reference} not found`);
    return prisma.transaction.update({
        where: { id: tx.id },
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

async function createRefund(
    data: Pick<
        RefundResult,
        "providerRefundId" | "amountMinor" | "status"
    > & {
        transactionReference: string;
        reason?: string | undefined;
        projectId?: string;
    },
) {
    const where: Prisma.TransactionWhereInput = {
        reference: data.transactionReference,
    };
    if (data.projectId !== undefined) {
        where.projectId = data.projectId;
    }

    const transaction = await prisma.transaction.findFirst({ where });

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
