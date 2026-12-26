/**
 * Authenticated dashboard operator routes mounted under /dashboard.
 * All routes are scoped to the authenticated user's projects via projectId.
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

const projectQuerySchema = z.object({
    projectId: z.string().min(1),
});

const transactionsQuerySchema = paginationQuerySchema.extend({
    projectId: z.string().min(1),
    provider: z.string().min(1).optional(),
    status: z.string().min(1).optional(),
    search: z.string().trim().min(1).optional(),
});

const webhooksQuerySchema = paginationQuerySchema.extend({
    projectId: z.string().min(1),
    provider: z.string().min(1).optional(),
    status: z.string().min(1).optional(),
});

const updateProviderBodySchema = z.object({
    isActive: z.boolean(),
});

const replayService = new ReplayService();

function requireProjectId(request: any, reply: any): string | null {
    const projectId = request.query.projectId as string | undefined;

    if (!projectId) {
        void reply.code(400).send({
            error: "Validation Error",
            message: "projectId is required.",
        });
        return null;
    }

    return projectId;
}

async function assertProjectOwnership(
    prisma: any,
    projectId: string,
    userId: string | null,
): Promise<boolean> {
    if (!userId) return false;

    const project = await prisma.project.findFirst({
        where: { id: projectId, userId, archivedAt: null },
        select: { id: true },
    });

    return Boolean(project);
}

export const dashboardRoutes: FastifyPluginAsync = async (fastify) => {
    // 1. Overview Dashboard Stats (project-scoped)
    fastify.get("/overview", async (request, reply) => {
        const userId = request.userId;
        const projectId = requireProjectId(request, reply);
        if (!projectId || !userId) return;
        const uid = userId!;

        const isOwner = await assertProjectOwnership(
            prisma,
            projectId,
            userId,
        );
        if (!isOwner) {
            return reply.code(404).send({
                error: "Not Found",
                message: "Project not found.",
            });
        }

        const projectWhere: Prisma.TransactionWhereInput = { projectId };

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
            prisma.transaction.count({ where: projectWhere }),
            prisma.transaction.count({
                where: { ...projectWhere, status: "succeeded" },
            }),
            prisma.transaction.count({
                where: { ...projectWhere, status: "pending" },
            }),
            prisma.transaction.count({
                where: { ...projectWhere, status: "failed" },
            }),
            prisma.transaction.aggregate({
                where: { ...projectWhere, status: "succeeded" },
                _sum: { amountMinor: true },
            }),
            prisma.transaction.groupBy({
                by: ["provider"],
                _count: { _all: true },
                where: projectWhere,
            }),
            prisma.transaction.findMany({
                where: projectWhere,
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
                where: { projectId },
                select: {
                    provider: true,
                    isActive: true,
                },
            }),
            prisma.webhookEvent.count({
                where: { providerConfig: { projectId }, status: "pending" },
            }),
            prisma.webhookEvent.count({
                where: { providerConfig: { projectId }, status: "failed" },
            }),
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

    // 2. Paginated & Filterable Transactions List (project-scoped)
    fastify.get("/transactions", async (request, reply) => {
        const userId = request.userId;
        const parsed = transactionsQuerySchema.safeParse(request.query);
        if (!parsed.success) {
            return reply.status(400).send({
                message: "Invalid query parameters",
                details: parsed.error.flatten().fieldErrors,
            });
        }

        const { projectId } = parsed.data;

        const isOwner = await assertProjectOwnership(
            prisma,
            projectId,
            userId,
        );
        if (!isOwner) {
            return reply.code(404).send({
                error: "Not Found",
                message: "Project not found.",
            });
        }

        const { page, limit, provider, status, search } = parsed.data;
        const skip = (page - 1) * limit;

        const where: Prisma.TransactionWhereInput = { projectId };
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

    // 3. Single Transaction Detail (project-scoped)
    fastify.get<{ Params: { reference: string } }>(
        "/transactions/:reference",
        async (request, reply) => {
            const userId = request.userId;
            const parsed = projectQuerySchema.safeParse(request.query);
            if (!parsed.success) {
                return reply.status(400).send({
                    message: "Invalid query parameters",
                    details: parsed.error.flatten().fieldErrors,
                });
            }

            const { projectId } = parsed.data;

            const isOwner = await assertProjectOwnership(
                prisma,
                projectId,
                userId,
            );
            if (!isOwner) {
                return reply.code(404).send({
                    error: "Not Found",
                    message: "Project not found.",
                });
            }

            const uid = userId!;

            const transaction = await prisma.transaction.findFirst({
                where: {
                    reference: request.params.reference,
                    projectId,
                    project: { userId: uid },
                },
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

    // 4. Paginated & Filterable Webhooks List (project-scoped)
    fastify.get("/webhooks", async (request, reply) => {
        const userId = request.userId;
        const parsed = webhooksQuerySchema.safeParse(request.query);
        if (!parsed.success) {
            return reply.status(400).send({
                message: "Invalid query parameters",
                details: parsed.error.flatten().fieldErrors,
            });
        }

        const { projectId } = parsed.data;

        const isOwner = await assertProjectOwnership(
            prisma,
            projectId,
            userId,
        );
        if (!isOwner) {
            return reply.code(404).send({
                error: "Not Found",
                message: "Project not found.",
            });
        }

        const { page, limit, provider, status } = parsed.data;
        const skip = (page - 1) * limit;

        const where: Prisma.WebhookEventWhereInput = {
            providerConfig: {
                projectId,
                ...(provider !== undefined && { provider }),
            },
        };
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

    // 5. Single Webhook Detail (project-scoped)
    fastify.get<{ Params: { id: string } }>(
        "/webhooks/:id",
        async (request, reply) => {
            const userId = request.userId;
            const parsed = projectQuerySchema.safeParse(request.query);
            if (!parsed.success) {
                return reply.status(400).send({
                    message: "Invalid query parameters",
                    details: parsed.error.flatten().fieldErrors,
                });
            }

            const { projectId } = parsed.data;

            const isOwner = await assertProjectOwnership(
                prisma,
                projectId,
                userId,
            );
            if (!isOwner) {
                return reply.code(404).send({
                    error: "Not Found",
                    message: "Project not found.",
                });
            }

            const uid = userId!;

            const webhookEvent = await prisma.webhookEvent.findFirst({
                where: {
                    id: request.params.id,
                    providerConfig: {
                        projectId,
                        project: { userId: uid },
                    },
                },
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

    // 6. Replay Webhook (project-scoped)
    fastify.post<{ Params: { id: string } }>(
        "/webhooks/:id/replay",
        async (request, reply) => {
            const userId = request.userId;
            const parsed = projectQuerySchema.safeParse(request.query);
            if (!parsed.success) {
                return reply.status(400).send({
                    message: "Invalid query parameters",
                    details: parsed.error.flatten().fieldErrors,
                });
            }

            const { projectId } = parsed.data;

            const isOwner = await assertProjectOwnership(
                prisma,
                projectId,
                userId,
            );
            if (!isOwner) {
                return reply.code(404).send({
                    error: "Not Found",
                    message: "Project not found.",
                });
            }

            const uid = userId!;

            const existing = await prisma.webhookEvent.findFirst({
                where: {
                    id: request.params.id,
                    providerConfig: {
                        projectId,
                        project: { userId: uid },
                    },
                },
                select: { id: true },
            });

            if (!existing) {
                return reply.status(404).send({
                    message: `Webhook event '${request.params.id}' not found`,
                });
            }

            await replayService.replayEvent(request.params.id, projectId);
            return { message: "Replay completed", id: request.params.id };
        },
    );

    // 7. List Provider Configurations (project-scoped)
    fastify.get("/providers", async (request, reply) => {
        const userId = request.userId;
        const parsed = projectQuerySchema.safeParse(request.query);
        if (!parsed.success) {
            return reply.status(400).send({
                message: "Invalid query parameters",
                details: parsed.error.flatten().fieldErrors,
            });
        }

        const { projectId } = parsed.data;

        const isOwner = await assertProjectOwnership(
            prisma,
            projectId,
            userId,
        );
        if (!isOwner) {
            return reply.code(404).send({
                error: "Not Found",
                message: "Project not found.",
            });
        }

        const configs = await prisma.providerConfig.findMany({
            where: { projectId },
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

    // 8. Toggle Provider Active Status (project-scoped)
    fastify.patch<{ Params: { provider: string } }>(
        "/providers/:provider",
        async (request, reply) => {
            const userId = request.userId;
            const parsed = projectQuerySchema.safeParse(request.query);
            if (!parsed.success) {
                return reply.status(400).send({
                    message: "Invalid query parameters",
                    details: parsed.error.flatten().fieldErrors,
                });
            }

            const { projectId } = parsed.data;

            const isOwner = await assertProjectOwnership(
                prisma,
                projectId,
                userId,
            );
            if (!isOwner) {
                return reply.code(404).send({
                    error: "Not Found",
                    message: "Project not found.",
                });
            }

            const bodyParsed = updateProviderBodySchema.safeParse(request.body);
            if (!bodyParsed.success) {
                return reply.status(400).send({
                    message: "Invalid request body",
                    details: bodyParsed.error.flatten().fieldErrors,
                });
            }

            const existing = await prisma.providerConfig.findFirst({
                where: { provider: request.params.provider, projectId },
                select: { id: true },
            });

            if (!existing) {
                return reply.status(404).send({
                    message: `Provider '${request.params.provider}' not found`,
                });
            }

            const updated = await prisma.providerConfig.update({
                where: { id: existing.id },
                data: { isActive: bodyParsed.data.isActive },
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
