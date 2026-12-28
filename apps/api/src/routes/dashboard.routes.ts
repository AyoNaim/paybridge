/**
 * Authenticated dashboard operator routes mounted under /dashboard.
 * All routes are scoped to the authenticated user's projects via projectId.
 */

import type {
    FastifyPluginAsync,
    FastifyReply,
    FastifyRequest,
} from "fastify";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import type { Prisma } from "@prisma/client";

import { env } from "../config/env.js";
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

const updateProviderCredentialsSchema = z
    .object({
        secretKey: z.string().min(1).max(4096).optional(),
        webhookSecretHash: z.string().min(1).max(4096).optional(),
    })
    .strict()
    .refine(
        (data) =>
            data.secretKey !== undefined ||
            data.webhookSecretHash !== undefined,
        {
            message: "Provide at least one credential to update.",
        },
    );

const replayService = new ReplayService();

type PaymentProvider = "paystack" | "flutterwave";

type WebhookUrlRequest = FastifyRequest<{
    Params: {
        projectId: string;
    };
}>;

/**
 * Checks whether the authenticated user owns an active project.
 */
async function assertProjectOwnership(
    projectId: string,
    userId: string | null | undefined,
): Promise<boolean> {
    if (!userId) {
        return false;
    }

    const project = await prisma.project.findFirst({
        where: {
            id: projectId,
            userId,
            archivedAt: null,
        },
        select: {
            id: true,
        },
    });

    return project !== null;
}

/**
 * Extracts projectId from query parameters.
 */
function requireProjectId(
    request: FastifyRequest,
    reply: FastifyReply,
): string | null {
    const query = request.query as { projectId?: string };
    const projectId = query.projectId;

    if (!projectId) {
        void reply.code(400).send({
            error: "Validation Error",
            message: "projectId is required.",
        });

        return null;
    }

    return projectId;
}

/**
 * Generates or retrieves a project-specific provider webhook URL.
 *
 * Existing tokens are reused. Tokens are never silently rotated.
 */
function createWebhookUrlHandler(provider: PaymentProvider) {
    return async (request: WebhookUrlRequest, reply: FastifyReply) => {
        const { projectId } = request.params;
        const userId = request.userId;

        // 1. Verify project ownership.
        const isOwner = await assertProjectOwnership(projectId, userId);

        if (!isOwner) {
            return reply.code(404).send({
                error: "Not Found",
                message: "Project not found.",
            });
        }

        // 2. Find the provider configuration belonging to this project.
        const providerConfig = await prisma.providerConfig.findFirst({
            where: {
                projectId,
                provider,
            },
            select: {
                id: true,
                webhookToken: true,
            },
        });

        if (!providerConfig) {
            return reply.code(404).send({
                error: "Not Found",
                message: `${provider} is not configured for this project.`,
            });
        }

        // 3. Reuse the existing token if one has already been generated.
        let token: string | null = providerConfig.webhookToken;
        let generated = false;

        if (!token) {
            const newToken = randomBytes(32).toString("hex");

            const updatedCount = await prisma.$executeRaw`
                UPDATE "ProviderConfig"
                SET "webhookToken" = ${newToken}
                WHERE "id" = ${providerConfig.id}
                AND "webhookToken" IS NULL
            `;

            generated = updatedCount > 0;

            // Read the persisted token. Another request may have created it first.
            const updatedConfig = await prisma.providerConfig.findUnique({
                where: {
                    id: providerConfig.id,
                },
                select: {
                    webhookToken: true,
                },
            });

            token = updatedConfig?.webhookToken ?? null;
        }

        if (!token) {
            request.log.error(
                {
                    providerConfigId: providerConfig.id,
                },
                "Failed to generate provider webhook token.",
            );

            return reply.code(500).send({
                error: "Internal Server Error",
                message: "Could not generate the webhook URL.",
            });
        }

        // 4. Build the public inbound webhook URL.
        const baseUrl = env.API_PUBLIC_URL.replace(/\/+$/, "");

        const webhookUrl = `${baseUrl}/webhooks/${provider}/${token}`;

        return reply.code(200).send({
            provider,
            projectId,
            webhookUrl,
            generated,
        });
    };
}

export const dashboardRoutes: FastifyPluginAsync = async (fastify) => {
    // 1. Overview Dashboard Stats (project-scoped)
    fastify.get("/overview", async (request, reply) => {
        const userId = request.userId;
        const projectId = requireProjectId(request, reply);

        if (!projectId || !userId) {
            return;
        }

        const isOwner = await assertProjectOwnership(projectId, userId);

        if (!isOwner) {
            return reply.code(404).send({
                error: "Not Found",
                message: "Project not found.",
            });
        }

        const projectWhere: Prisma.TransactionWhereInput = {
            projectId,
        };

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
            prisma.transaction.count({
                where: projectWhere,
            }),

            prisma.transaction.count({
                where: {
                    ...projectWhere,
                    status: "succeeded",
                },
            }),

            prisma.transaction.count({
                where: {
                    ...projectWhere,
                    status: "pending",
                },
            }),

            prisma.transaction.count({
                where: {
                    ...projectWhere,
                    status: "failed",
                },
            }),

            prisma.transaction.aggregate({
                where: {
                    ...projectWhere,
                    status: "succeeded",
                },
                _sum: {
                    amountMinor: true,
                },
            }),

            prisma.transaction.groupBy({
                by: ["provider"],
                _count: {
                    _all: true,
                },
                where: projectWhere,
            }),

            prisma.transaction.findMany({
                where: projectWhere,
                take: 10,
                orderBy: {
                    createdAt: "desc",
                },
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
                where: {
                    projectId,
                },
                select: {
                    provider: true,
                    isActive: true,
                },
            }),

            prisma.webhookEvent.count({
                where: {
                    providerConfig: {
                        projectId,
                    },
                    status: "pending",
                },
            }),

            prisma.webhookEvent.count({
                where: {
                    providerConfig: {
                        projectId,
                    },
                    status: "failed",
                },
            }),
        ]);

        return {
            summary: {
                totalTransactions,
                successfulTransactions,
                pendingTransactions,
                failedTransactions,
                successfulVolumeMinor:
                    successfulVolume._sum.amountMinor ?? 0,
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
        const userId = request.userId;

        const parsed = transactionsQuerySchema.safeParse(request.query);

        if (!parsed.success) {
            return reply.code(400).send({
                message: "Invalid query parameters",
                details: parsed.error.flatten().fieldErrors,
            });
        }

        const { projectId, page, limit, provider, status, search } =
            parsed.data;

        const isOwner = await assertProjectOwnership(projectId, userId);

        if (!isOwner) {
            return reply.code(404).send({
                error: "Not Found",
                message: "Project not found.",
            });
        }

        const skip = (page - 1) * limit;

        const where: Prisma.TransactionWhereInput = {
            projectId,
        };

        if (provider !== undefined) {
            where.provider = provider;
        }

        if (status !== undefined) {
            where.status = status;
        }

        if (search !== undefined) {
            where.OR = [
                {
                    reference: {
                        contains: search,
                        mode: "insensitive",
                    },
                },
                {
                    customerEmail: {
                        contains: search,
                        mode: "insensitive",
                    },
                },
                {
                    providerTransactionId: {
                        contains: search,
                        mode: "insensitive",
                    },
                },
            ];
        }

        const [data, total] = await Promise.all([
            prisma.transaction.findMany({
                where,
                take: limit,
                skip,
                orderBy: {
                    createdAt: "desc",
                },
            }),

            prisma.transaction.count({
                where,
            }),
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
            const userId = request.userId;

            const parsed = projectQuerySchema.safeParse(request.query);

            if (!parsed.success) {
                return reply.code(400).send({
                    message: "Invalid query parameters",
                    details: parsed.error.flatten().fieldErrors,
                });
            }

            const { projectId } = parsed.data;

            const isOwner = await assertProjectOwnership(projectId, userId);

            if (!isOwner) {
                return reply.code(404).send({
                    error: "Not Found",
                    message: "Project not found.",
                });
            }

            const transaction = await prisma.transaction.findFirst({
                where: {
                    reference: request.params.reference,
                    projectId,
                },
                include: {
                    refunds: {
                        orderBy: {
                            createdAt: "desc",
                        },
                    },
                },
            });

            if (!transaction) {
                return reply.code(404).send({
                    message: `Transaction '${request.params.reference}' not found.`,
                });
            }

            return transaction;
        },
    );

    // 4. Paginated & Filterable Webhooks List
    fastify.get("/webhooks", async (request, reply) => {
        const userId = request.userId;

        const parsed = webhooksQuerySchema.safeParse(request.query);

        if (!parsed.success) {
            return reply.code(400).send({
                message: "Invalid query parameters",
                details: parsed.error.flatten().fieldErrors,
            });
        }

        const { projectId, page, limit, provider, status } = parsed.data;

        const isOwner = await assertProjectOwnership(projectId, userId);

        if (!isOwner) {
            return reply.code(404).send({
                error: "Not Found",
                message: "Project not found.",
            });
        }

        const skip = (page - 1) * limit;

        const where: Prisma.WebhookEventWhereInput = {
            providerConfig: {
                projectId,
                ...(provider !== undefined ? { provider } : {}),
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
                orderBy: {
                    createdAt: "desc",
                },
                include: {
                    attempts: {
                        orderBy: {
                            createdAt: "desc",
                        },
                    },
                    providerConfig: {
                        select: {
                            provider: true,
                        },
                    },
                },
            }),

            prisma.webhookEvent.count({
                where,
            }),
        ]);

        return {
            data: data.map((row) => ({
                ...row,
                provider: row.providerConfig?.provider ?? "unknown",
            })),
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
            const userId = request.userId;

            const parsed = projectQuerySchema.safeParse(request.query);

            if (!parsed.success) {
                return reply.code(400).send({
                    message: "Invalid query parameters",
                    details: parsed.error.flatten().fieldErrors,
                });
            }

            const { projectId } = parsed.data;

            const isOwner = await assertProjectOwnership(projectId, userId);

            if (!isOwner) {
                return reply.code(404).send({
                    error: "Not Found",
                    message: "Project not found.",
                });
            }

            const webhookEvent = await prisma.webhookEvent.findFirst({
                where: {
                    id: request.params.id,
                    providerConfig: {
                        projectId,
                    },
                },
                include: {
                    attempts: {
                        orderBy: {
                            createdAt: "desc",
                        },
                    },
                    providerConfig: {
                        select: {
                            provider: true,
                        },
                    },
                },
            });

            if (!webhookEvent) {
                return reply.status(404).send({
                    message: `Webhook event '${request.params.id}' not found`,
                });
            }

            const { providerConfig, ...rest } = webhookEvent;
            return {
                ...rest,
                provider: providerConfig?.provider ?? "unknown",
            };
        },
    );

    // 6. Replay Webhook
    fastify.post<{ Params: { id: string } }>(
        "/webhooks/:id/replay",
        async (request, reply) => {
            const userId = request.userId;

            const parsed = projectQuerySchema.safeParse(request.query);

            if (!parsed.success) {
                return reply.code(400).send({
                    message: "Invalid query parameters",
                    details: parsed.error.flatten().fieldErrors,
                });
            }

            const { projectId } = parsed.data;

            const isOwner = await assertProjectOwnership(projectId, userId);

            if (!isOwner) {
                return reply.code(404).send({
                    error: "Not Found",
                    message: "Project not found.",
                });
            }

            const existing = await prisma.webhookEvent.findFirst({
                where: {
                    id: request.params.id,
                    providerConfig: {
                        projectId,
                    },
                },
                select: {
                    id: true,
                },
            });

            if (!existing) {
                return reply.code(404).send({
                    message: `Webhook event '${request.params.id}' not found.`,
                });
            }

            await replayService.replayEvent(request.params.id, projectId);

            return {
                message: "Replay requested.",
                id: request.params.id,
            };
        },
    );

    // 7. List Provider Configurations
    fastify.get("/providers", async (request, reply) => {
        const userId = request.userId;

        const parsed = projectQuerySchema.safeParse(request.query);

        if (!parsed.success) {
            return reply.code(400).send({
                message: "Invalid query parameters",
                details: parsed.error.flatten().fieldErrors,
            });
        }

        const { projectId } = parsed.data;

        const isOwner = await assertProjectOwnership(projectId, userId);

        if (!isOwner) {
            return reply.code(404).send({
                error: "Not Found",
                message: "Project not found.",
            });
        }

        const configs = await prisma.providerConfig.findMany({
            where: {
                projectId,
            },
            orderBy: {
                provider: "asc",
            },
            select: {
                id: true,
                provider: true,
                isActive: true,
                secretKey: true,
                webhookSecretHash: true,
                webhookToken: true,
                createdAt: true,
                updatedAt: true,
            },
        });

        return configs.map(
            ({ secretKey, webhookSecretHash, webhookToken, ...rest }) => ({
                ...rest,
                hasSecretKey: Boolean(secretKey),
                hasWebhookSecret: Boolean(webhookSecretHash),
                hasWebhookUrl: Boolean(webhookToken),
            }),
        );
    });


    const createProviderSchema = z.object({
        secretKey: z.string().trim().min(1, "Provider secret key is required"),
        webhookSecretHash: z.string().trim().min(1).optional(),
    });

    type CreateProviderBody = z.infer<typeof createProviderSchema>;

    fastify.post<{ Params: { provider: string } }>(
        "/providers/:provider/credentials",
        async (request, reply) => {
            const projectId = requireProjectId(request, reply);

            if (!projectId) return;

            const userId = request.userId;

            if (!userId) {
                return reply.code(401).send({
                    error: "Unauthorized",
                    message: "Authentication is required.",
                });
            }

            // Validate request body.
            const parsed = createProviderSchema.safeParse(request.body);

            if (!parsed.success) {
                return reply.code(400).send({
                    error: "Validation error",
                    message: parsed.error.issues[0]?.message ?? "Invalid request body.",
                });
            }

            const provider = request.params.provider;

            if (provider !== "paystack" && provider !== "flutterwave") {
                return reply.code(400).send({
                    error: "Validation Error",
                    message: "Unsupported payment provider.",
                });
            }

            const { secretKey, webhookSecretHash } = parsed.data;

            // Flutterwave requires its webhook secret hash for webhook verification.
            if (provider === "flutterwave" && !webhookSecretHash) {
                return reply.code(400).send({
                    error: "Validation error",
                    message: "Flutterwave webhook secret hash is required.",
                });
            }

            // Verify project ownership.
            const ownsProject = await assertProjectOwnership(projectId, userId);

            if (!ownsProject) {
                return reply.code(404).send({
                    error: "Not found",
                    message: "Project not found.",
                });
            }

            try {
                // Prevent duplicate provider configurations.
                const existingConfig = await prisma.providerConfig.findUnique({
                    where: {
                        projectId_provider: {
                            projectId,
                            provider,
                        },
                    },
                    select: { id: true },
                });

                if (existingConfig) {
                    return reply.code(409).send({
                        error: "Conflict",
                        message: `${provider} is already configured for this project.`,
                    });
                }

                const config = await prisma.providerConfig.create({
                    data: {
                        projectId,
                        provider,
                        secretKey,
                        webhookSecretHash: webhookSecretHash ?? null,
                    },
                    select: {
                        id: true,
                        projectId: true,
                        provider: true,
                        isActive: true,
                        webhookToken: true,
                        createdAt: true,
                    },
                });

                return reply.code(201).send({
                    message: `${provider} configuration created successfully.`,
                    provider: {
                        id: config.id,
                        projectId: config.projectId,
                        provider: config.provider,
                        isActive: config.isActive,
                        hasWebhookSecret: Boolean(webhookSecretHash),
                        hasWebhookUrl: Boolean(config.webhookToken),
                        createdAt: config.createdAt,
                    },
                });
            } catch (error) {
                // Handle concurrent requests that attempt to create the same config.
                if (
                    typeof error === "object" &&
                    error !== null &&
                    "code" in error &&
                    error.code === "P2002"
                ) {
                    return reply.code(409).send({
                        error: "Conflict",
                        message: `${provider} is already configured for this project.`,
                    });
                }

                request.log.error(error, "Failed to create provider configuration");

                return reply.code(500).send({
                    error: "Internal server error",
                    message: "Could not create provider configuration.",
                });
            }
        },
    );


    // 8. Save or Update Provider Credentials
    fastify.patch<{ Params: { provider: string } }>(
        "/providers/:provider/credentials",
        async (request, reply) => {
            const userId = request.userId;

            // Validate project ownership.
            const parsed = projectQuerySchema.safeParse(request.query);

            if (!parsed.success) {
                return reply.code(400).send({
                    message: "Invalid query parameters",
                    details: parsed.error.flatten().fieldErrors,
                });
            }

            const { projectId } = parsed.data;

            const isOwner = await assertProjectOwnership(projectId, userId);

            if (!isOwner) {
                return reply.code(404).send({
                    error: "Not Found",
                    message: "Project not found.",
                });
            }

            // Validate provider.
            const provider = request.params.provider;

            if (
                provider !== "paystack" &&
                provider !== "flutterwave"
            ) {
                return reply.code(400).send({
                    error: "Validation Error",
                    message: "Unsupported payment provider.",
                });
            }

            // Validate submitted credentials.
            const bodyParsed = updateProviderCredentialsSchema.safeParse(
                request.body,
            );

            if (!bodyParsed.success) {
                return reply.code(400).send({
                    error: "Validation Error",
                    message: "Invalid provider credentials.",
                    details: bodyParsed.error.flatten().fieldErrors,
                });
            }

            // Find the provider configuration belonging to this project.
            const existing = await prisma.providerConfig.findFirst({
                where: {
                    projectId,
                    provider,
                },
                select: {
                    id: true,
                },
            });

            if (!existing) {
                return reply.code(404).send({
                    error: "Not Found",
                    message: `${provider} is not configured for this project.`,
                });
            }

            const credentials = bodyParsed.data;

            // Only update fields explicitly supplied by the user.
            const updated = await prisma.providerConfig.update({
                where: {
                    id: existing.id,
                },
                data: {
                    ...(credentials.secretKey !== undefined
                        ? { secretKey: credentials.secretKey }
                        : {}),

                    ...(credentials.webhookSecretHash !== undefined
                        ? {
                            webhookSecretHash:
                                credentials.webhookSecretHash,
                        }
                        : {}),
                },
                select: {
                    id: true,
                    provider: true,
                    isActive: true,
                    secretKey: true,
                    webhookSecretHash: true,
                    webhookToken: true,
                    createdAt: true,
                    updatedAt: true,
                },
            });

            // Never return credential values to the browser.
            const {
                secretKey,
                webhookSecretHash,
                webhookToken,
                ...safeConfig
            } = updated;

            return reply.code(200).send({
                ...safeConfig,
                hasSecretKey: Boolean(secretKey),
                hasWebhookSecret: Boolean(webhookSecretHash),
                hasWebhookUrl: Boolean(webhookToken),
                message: "Provider credentials updated successfully.",
            });
        },
    );

    // 8. Generate or Retrieve Paystack Webhook URL
    fastify.post<{ Params: { projectId: string } }>(
        "/projects/:projectId/providers/paystack/webhook-url",
        createWebhookUrlHandler("paystack"),
    );

    // 9. Generate or Retrieve Flutterwave Webhook URL
    fastify.post<{ Params: { projectId: string } }>(
        "/projects/:projectId/providers/flutterwave/webhook-url",
        createWebhookUrlHandler("flutterwave"),
    );

    // 10. Toggle Provider Active Status
    fastify.patch<{ Params: { provider: string } }>(
        "/providers/:provider",
        async (request, reply) => {
            const userId = request.userId;

            const parsed = projectQuerySchema.safeParse(request.query);

            if (!parsed.success) {
                return reply.code(400).send({
                    message: "Invalid query parameters",
                    details: parsed.error.flatten().fieldErrors,
                });
            }

            const { projectId } = parsed.data;

            const isOwner = await assertProjectOwnership(projectId, userId);

            if (!isOwner) {
                return reply.code(404).send({
                    error: "Not Found",
                    message: "Project not found.",
                });
            }

            const bodyParsed = updateProviderBodySchema.safeParse(
                request.body,
            );

            if (!bodyParsed.success) {
                return reply.code(400).send({
                    message: "Invalid request body",
                    details: bodyParsed.error.flatten().fieldErrors,
                });
            }

            const provider = request.params.provider;

            if (provider !== "paystack" && provider !== "flutterwave") {
                return reply.code(400).send({
                    error: "Validation Error",
                    message: "Unsupported payment provider.",
                });
            }

            const existing = await prisma.providerConfig.findFirst({
                where: {
                    provider,
                    projectId,
                },
                select: {
                    id: true,
                },
            });

            if (!existing) {
                return reply.code(404).send({
                    message: `Provider '${provider}' not found.`,
                });
            }

            const updated = await prisma.providerConfig.update({
                where: {
                    id: existing.id,
                },
                data: {
                    isActive: bodyParsed.data.isActive,
                },
                select: {
                    id: true,
                    provider: true,
                    isActive: true,
                    secretKey: true,
                    webhookSecretHash: true,
                    webhookToken: true,
                    createdAt: true,
                    updatedAt: true,
                },
            });

            const {
                webhookSecretHash,
                webhookToken,
                secretKey,
                ...rest
            } = updated;

            return {
                ...rest,
                hasSecretKey: Boolean(secretKey),
                hasWebhookSecret: Boolean(webhookSecretHash),
                hasWebhookUrl: Boolean(webhookToken),
            };
        },
    );
};

export default dashboardRoutes;