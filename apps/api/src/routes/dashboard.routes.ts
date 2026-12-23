/**
 * Authenticated dashboard operator routes mounted under /dashboard.
 */

import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import type { Prisma } from "@prisma/client";

import prisma from "../persistence/db.js";
import { ReplayService } from "../services/replay.service.js";

const paginationQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
});

const transactionsQuerySchema = paginationQuerySchema.extend({
    provider: z.string().min(1).optional(),
    status: z.string().min(1).optional(),
    search: z.string().trim().min(1).optional(),
});

const webhooksQuerySchema = paginationQuerySchema.extend({
    provider: z.string().min(1).optional(),
    status: z.string().min(1).optional(),
});

const updateProviderBodySchema = z.object({
    isActive: z.boolean(),
});

const replayService = new ReplayService();

export const dashboardRoutes: FastifyPluginAsync = async (fastify) => {
    // 1. Overview Dashboard Stats
    fastify.get("/overview", async () => {
        const [
            totalTransactions,
            successfulTransactions,
            pendingTransactions,
            failedTransactions,
            successfulVolume,
            transactionsByProvider,
            recentTransactions,
            providers,
            pendingWebhooks,
            failedWebhooks,
        ] = await Promise.all([
            prisma.transaction.count(),
            prisma.transaction.count({ where: { status: "succeeded" } }),
            prisma.transaction.count({ where: { status: "pending" } }),
            prisma.transaction.count({ where: { status: "failed" } }),
            prisma.transaction.aggregate({
                where: { status: "succeeded" },
                _sum: { amountMinor: true },
            }),
            prisma.transaction.groupBy({
                by: ["provider"],
                _count: { _all: true },
            }),
            prisma.transaction.findMany({
                take: 10,
                orderBy: { createdAt: "desc" },
                select: {
                    reference: true,
                    provider: true,
                    amountMinor: true,
                    currency: true,
                    status: true,
                    createdAt: true,
                },
            }),
            prisma.providerConfig.findMany({
                select: {
                    provider: true,
                    isActive: true,
                },
            }),
            prisma.webhookEvent.count({ where: { status: "pending" } }),
            prisma.webhookEvent.count({ where: { status: "failed" } }),
        ]);

        return {
            summary: {
                totalTransactions,
                successfulTransactions,
                pendingTransactions,
                failedTransactions,
                successfulVolumeMinor: successfulVolume._sum.amountMinor ?? 0,
            },
            transactionsByProvider: transactionsByProvider.map((row) => ({
                provider: row.provider,
                count: row._count._all,
            })),
            recentTransactions,
            providers,
            pendingWebhooks,
            failedWebhooks,
        };
    });

    // 2. Paginated & Filterable Transactions List
    fastify.get("/transactions", async (request, reply) => {
        const parsed = transactionsQuerySchema.safeParse(request.query);
        if (!parsed.success) {
            return reply.status(400).send({
                message: "Invalid query parameters",
                details: parsed.error.flatten().fieldErrors,
            });
        }

        const { page, limit, provider, status, search } = parsed.data;
        const skip = (page - 1) * limit;

        const where: Prisma.TransactionWhereInput = {};
        if (provider !== undefined) {
            where.provider = provider;
        }
        if (status !== undefined) {
            where.status = status;
        }
        if (search !== undefined) {
            where.OR = [
                { reference: { contains: search, mode: "insensitive" } },
                { customerEmail: { contains: search, mode: "insensitive" } },
                { providerTransactionId: { contains: search, mode: "insensitive" } },
            ];
        }

        const [data, total] = await Promise.all([
            prisma.transaction.findMany({
                where,
                take: limit,
                skip,
                orderBy: { createdAt: "desc" },
            }),
            prisma.transaction.count({ where }),
        ]);

        return {
            data,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.max(1, Math.ceil(total / limit)),
            },
        };
    });

    // 3. Single Transaction Detail
    fastify.get<{ Params: { reference: string } }>(
        "/transactions/:reference",
        async (request, reply) => {
            const transaction = await prisma.transaction.findUnique({
                where: { reference: request.params.reference },
                include: { refunds: { orderBy: { createdAt: "desc" } } },
            });

            if (!transaction) {
                return reply.status(404).send({
                    message: `Transaction '${request.params.reference}' not found`,
                });
            }

            return transaction;
        },
    );

    // 4. Paginated & Filterable Webhooks List
    fastify.get("/webhooks", async (request, reply) => {
        const parsed = webhooksQuerySchema.safeParse(request.query);
        if (!parsed.success) {
            return reply.status(400).send({
                message: "Invalid query parameters",
                details: parsed.error.flatten().fieldErrors,
            });
        }

        const { page, limit, provider, status } = parsed.data;
        const skip = (page - 1) * limit;

        const where: Prisma.WebhookEventWhereInput = {};
        if (provider !== undefined) {
            where.provider = provider;
        }
        if (status !== undefined) {
            where.status = status;
        }

        const [data, total] = await Promise.all([
            prisma.webhookEvent.findMany({
                where,
                take: limit,
                skip,
                orderBy: { createdAt: "desc" },
                include: { attempts: { orderBy: { createdAt: "desc" } } },
            }),
            prisma.webhookEvent.count({ where }),
        ]);

        return {
            data,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.max(1, Math.ceil(total / limit)),
            },
        };
    });

    // 5. Single Webhook Detail
    fastify.get<{ Params: { id: string } }>(
        "/webhooks/:id",
        async (request, reply) => {
            const webhookEvent = await prisma.webhookEvent.findUnique({
                where: { id: request.params.id },
                include: { attempts: { orderBy: { createdAt: "desc" } } },
            });

            if (!webhookEvent) {
                return reply.status(404).send({
                    message: `Webhook event '${request.params.id}' not found`,
                });
            }

            return webhookEvent;
        },
    );

    // 6. Replay Webhook
    fastify.post<{ Params: { id: string } }>(
        "/webhooks/:id/replay",
        async (request, reply) => {
            const existing = await prisma.webhookEvent.findUnique({
                where: { id: request.params.id },
                select: { id: true },
            });

            if (!existing) {
                return reply.status(404).send({
                    message: `Webhook event '${request.params.id}' not found`,
                });
            }

            await replayService.replayEvent(request.params.id);
            return { message: "Replay completed", id: request.params.id };
        },
    );

    // 7. List Provider Configurations (never expose raw secret keys)
    fastify.get("/providers", async () => {
        const configs = await prisma.providerConfig.findMany({
            orderBy: { provider: "asc" },
            select: {
                id: true,
                provider: true,
                isActive: true,
                webhookSecretHash: true,
                createdAt: true,
                updatedAt: true,
            },
        });

        return configs.map(({ webhookSecretHash, ...rest }) => ({
            ...rest,
            hasWebhookSecret: Boolean(webhookSecretHash),
        }));
    });

    // 8. Toggle Provider Active Status
    fastify.patch<{ Params: { provider: string } }>(
        "/providers/:provider",
        async (request, reply) => {
            const parsed = updateProviderBodySchema.safeParse(request.body);
            if (!parsed.success) {
                return reply.status(400).send({
                    message: "Invalid request body",
                    details: parsed.error.flatten().fieldErrors,
                });
            }

            const existing = await prisma.providerConfig.findUnique({
                where: { provider: request.params.provider },
                select: { id: true },
            });

            if (!existing) {
                return reply.status(404).send({
                    message: `Provider '${request.params.provider}' not found`,
                });
            }

            const updated = await prisma.providerConfig.update({
                where: { provider: request.params.provider },
                data: { isActive: parsed.data.isActive },
                select: {
                    id: true,
                    provider: true,
                    isActive: true,
                    webhookSecretHash: true,
                    createdAt: true,
                    updatedAt: true,
                },
            });

            const { webhookSecretHash, ...rest } = updated;
            return {
                ...rest,
                hasWebhookSecret: Boolean(webhookSecretHash),
            };
        },
    );
};

export default dashboardRoutes;