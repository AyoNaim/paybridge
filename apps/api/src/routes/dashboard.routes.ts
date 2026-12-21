/**
 * Authenticated dashboard operator routes (/v1/dashboard/transactions, webhooks, replay, providers).
 */

import type { FastifyPluginAsync } from "fastify";
import prisma from "../persistence/db.js";

export const dashboardRoutes: FastifyPluginAsync = async (fastify) => {
    fastify.get('/overview', async (request) => {
        const [
            totalTransactions,
            successfulTransactions,
            pendingTransactions,
            failedTransactions,
            successfulVolume,
            transactionsByProvider,
            recentTransactions,
            providers,
            pendingWebhooks
        ] = await Promise.all([
            prisma.transaction.count(),
            prisma.transaction.count({ where: { status: 'succeeded' } }),
            prisma.transaction.count({ where: { status: 'pending' } }),
            prisma.transaction.count({ where: { status: 'failed' } }),
            prisma.transaction.aggregate({
                where: { status: 'succeeded' },
                _sum: { amountMinor: true }
            }),
            prisma.transaction.groupBy({
                by: ['provider'],
                _count: { _all: true }
            }),
            prisma.transaction.findMany({
                take: 10,
                orderBy: { createdAt: 'desc' },
                select: {
                    reference: true,
                    provider: true,
                    amountMinor: true,
                    currency: true,
                    status: true,
                    createdAt: true,
                }
            }),
            prisma.providerConfig.findMany({
                select: {
                    provider: true,
                    isActive: true,
                }
            }),
            prisma.webhookEvent.count({ where: { status: 'pending' } })
        ]);
        return {
            summary: {
                totalTransactions,
                successfulTransactions,
                pendingTransactions,
                failedTransactions,
                successfulVolumeMinor: successfulVolume._sum.amountMinor ?? 0,
            },
            transactionsByProvider,
            recentTransactions,
            providers,
            pendingWebhooks,
        };
    });
};

export default dashboardRoutes;

