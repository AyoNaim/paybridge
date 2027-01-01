import type { FastifyInstance, FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { randomBytes } from "node:crypto";
import prisma from "../persistence/db.js";

const createWebhookEndpointSchema = z.object({
    name: z.string().trim().min(1).max(100).optional(),
    url: z.string().url(),
    events: z.array(z.string().trim().min(1)).default([]),
});

const updateWebhookEndpointSchema = z.object({
    name: z.string().trim().min(1).max(100).nullable().optional(),
    url: z.string().url().optional(),
    events: z.array(z.string().trim().min(1)).optional(),
    isActive: z.boolean().optional(),
}).refine(
    (data) => Object.keys(data).length > 0,
    { message: "At least one field must be provided" }
);

const deliveryQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
});

function validateWebhookUrl(value: string) {
    const url = new URL(value);

    if (url.username || url.password) {
        throw new Error("Webhook URLs cannot contain credentials");
    }

    if (
        process.env.NODE_ENV === "production" &&
        url.protocol !== "https:"
    ) {
        throw new Error("Webhook URLs must use HTTPS");
    }

    if (!["http:", "https:"].includes(url.protocol)) {
        throw new Error("Unsupported webhook URL protocol");
    }

    return url.toString();
}

export const webhookEndpointsRoutes: FastifyPluginAsync = async (fastify) => {
    // List all webhook endpoints belonging to a project.
    fastify.get("/:projectId/webhook-endpoints", async (request, reply) => {
        const { projectId } = request.params as { projectId: string };
        const userId = request.userId;

        if (!userId) {
            return reply.code(401).send({
                error: "Unauthorized",
                message: "Authentication is required.",
            });
        }

        const project = await prisma.project.findFirst({
            where: { id: projectId, userId },
            select: { id: true },
        });

        if (!project) {
            return reply.code(404).send({
                message: "Project not found",
            });
        }

        const endpoints = await prisma.webhookEndpoint.findMany({
            where: { projectId },
            select: {
                id: true,
                name: true,
                url: true,
                events: true,
                isActive: true,
                _count: {
                    select: {
                        deliveries: true
                    }
                },
                createdAt: true,
                updatedAt: true,
            },
            orderBy: { createdAt: "desc" },
        });

        return reply.send({ endpoints });
    });

    // Get details and delivery statistics for one webhook endpoint.
    fastify.get(
        "/:projectId/webhook-endpoints/:endpointId",
        async (request, reply) => {
            const { projectId, endpointId } = request.params as {
                projectId: string;
                endpointId: string;
            };

            const userId = request.userId;

            if (!userId) {
                return reply.code(401).send({
                    error: "Unauthorized",
                    message: "Authentication is required.",
                });
            }

            const project = await prisma.project.findFirst({
                where: { id: projectId, userId },
                select: { id: true },
            });

            if (!project) {
                return reply.code(404).send({
                    message: "Project not found",
                });
            }

            const endpoint = await prisma.webhookEndpoint.findFirst({
                where: {
                    id: endpointId,
                    projectId,
                },
                select: {
                    id: true,
                    name: true,
                    url: true,
                    events: true,
                    isActive: true,
                    createdAt: true,
                    updatedAt: true,
                    _count: {
                        select: {
                            deliveries: true,
                        },
                    },
                },
            });

            if (!endpoint) {
                return reply.code(404).send({
                    message: "Webhook endpoint not found",
                });
            }

            const deliveryStats = await prisma.webhookDelivery.groupBy({
                by: ["status"],
                where: {
                    webhookEndpointId: endpointId,
                },
                _count: {
                    _all: true,
                },
            });

            const stats: Record<string, number> = {
                pending: 0,
                processing: 0,
                retrying: 0,
                delivered: 0,
                failed: 0,
            };

            for (const item of deliveryStats) {
                stats[item.status] = item._count._all;
            }

            return reply.send({
                endpoint,
                stats,
            });
        }
    );

    // Get paginated delivery history for one webhook endpoint.
    fastify.get(
        "/:projectId/webhook-endpoints/:endpointId/deliveries",
        async (request, reply) => {
            const { projectId, endpointId } = request.params as {
                projectId: string;
                endpointId: string;
            };

            const userId = request.userId;

            if (!userId) {
                return reply.code(401).send({
                    error: "Unauthorized",
                    message: "Authentication is required.",
                });
            }

            const parsed = deliveryQuerySchema.safeParse(request.query);

            if (!parsed.success) {
                return reply.code(400).send({
                    message: "Invalid pagination parameters",
                    errors: parsed.error.flatten(),
                });
            }

            const { page, limit } = parsed.data;
            const skip = (page - 1) * limit;

            const project = await prisma.project.findFirst({
                where: { id: projectId, userId },
                select: { id: true },
            });

            if (!project) {
                return reply.code(404).send({
                    message: "Project not found",
                });
            }

            const endpoint = await prisma.webhookEndpoint.findFirst({
                where: {
                    id: endpointId,
                    projectId,
                },
                select: { id: true },
            });

            if (!endpoint) {
                return reply.code(404).send({
                    message: "Webhook endpoint not found",
                });
            }

            const [deliveries, total] = await Promise.all([
                prisma.webhookDelivery.findMany({
                    where: {
                        webhookEndpointId: endpointId,
                    },
                    include: {
                        webhookEvent: {
                            select: {
                                id: true,
                                eventType: true,
                                normalizedPayload: true,
                                createdAt: true,
                            },
                        },
                        attempts: {
                            orderBy: {
                                attemptNumber: "desc",
                            },
                            select: {
                                id: true,
                                attemptNumber: true,
                                responseStatus: true,
                                responseBody: true,
                                error: true,
                                durationMs: true,
                                createdAt: true,
                            },
                        },
                    },
                    orderBy: {
                        createdAt: "desc",
                    },
                    skip,
                    take: limit,
                }),

                prisma.webhookDelivery.count({
                    where: {
                        webhookEndpointId: endpointId,
                    },
                }),
            ]);

            return reply.send({
                deliveries,
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages: Math.ceil(total / limit),
                    hasNextPage: page * limit < total,
                    hasPreviousPage: page > 1,
                },
            });
        }
    );

    // Create a webhook endpoint.
    fastify.post("/:projectId/webhook-endpoints", async (request, reply) => {
        const { projectId } = request.params as { projectId: string };
        const userId = request.userId;

        if (!userId) {
            return reply.code(401).send({
                error: "Unauthorized",
                message: "Authentication is required.",
            });
        }

        const parsed = createWebhookEndpointSchema.safeParse(request.body);

        if (!parsed.success) {
            return reply.code(400).send({
                message: "Invalid webhook endpoint details",
                errors: parsed.error.flatten(),
            });
        }

        const project = await prisma.project.findFirst({
            where: { id: projectId, userId },
            select: { id: true },
        });

        if (!project) {
            return reply.code(404).send({
                message: "Project not found",
            });
        }

        let url: string;

        try {
            url = validateWebhookUrl(parsed.data.url);
        } catch (error) {
            return reply.code(400).send({
                message: error instanceof Error
                    ? error.message
                    : "Invalid webhook URL",
            });
        }

        const signingSecret = randomBytes(32).toString("hex");

        const endpoint = await prisma.webhookEndpoint.create({
            data: {
                projectId,
                name: parsed.data.name ?? null,
                url,
                events: parsed.data.events,
                signingSecret,
            },
            select: {
                id: true,
                name: true,
                url: true,
                events: true,
                isActive: true,
                createdAt: true,
            },
        });

        return reply.code(201).send({
            message: "Webhook endpoint created",
            endpoint,
            signingSecret,
        });
    });


    // Regenerate the signing secret for a webhook endpoint.
    fastify.post(
        "/:projectId/webhook-endpoints/:endpointId/rotate-secret",
        async (request, reply) => {
            const { projectId, endpointId } = request.params as {
                projectId: string;
                endpointId: string;
            };

            const userId = request.userId;

            if (!userId) {
                return reply.code(401).send({
                    error: "Unauthorized",
                    message: "Authentication is required.",
                });
            }

            // 1. Verify that the authenticated user owns the project.
            const project = await prisma.project.findFirst({
                where: {
                    id: projectId,
                    userId,
                },
                select: {
                    id: true,
                },
            });

            if (!project) {
                return reply.code(404).send({
                    message: "Project not found",
                });
            }

            // 2. Verify that the endpoint belongs to this project.
            const existingEndpoint =
                await prisma.webhookEndpoint.findFirst({
                    where: {
                        id: endpointId,
                        projectId,
                    },
                    select: {
                        id: true,
                    },
                });

            if (!existingEndpoint) {
                return reply.code(404).send({
                    message: "Webhook endpoint not found",
                });
            }

            // 3. Generate a cryptographically secure replacement secret.
            const signingSecret = randomBytes(32).toString("hex");

            // 4. Replace the existing secret in the database.
            await prisma.webhookEndpoint.update({
                where: {
                    id: endpointId,
                },
                data: {
                    signingSecret,
                },
                select: {
                    id: true,
                },
            });

            // Prevent the one-time secret from being cached.
            reply.header("Cache-Control", "no-store");

            // 5. Return the new secret exactly once.
            return reply.send({
                message: "Webhook signing secret regenerated successfully",
                signingSecret,
            });
        }
    );


    // Update an endpoint.
    fastify.patch(
        "/:projectId/webhook-endpoints/:endpointId",
        async (request, reply) => {
            const { projectId, endpointId } = request.params as {
                projectId: string;
                endpointId: string;
            };

            const userId = request.userId;

            if (!userId) {
                return reply.code(401).send({
                    error: "Unauthorized",
                    message: "Authentication is required.",
                });
            }

            const parsed = updateWebhookEndpointSchema.safeParse(request.body);

            if (!parsed.success) {
                return reply.code(400).send({
                    message: "Invalid webhook endpoint details",
                    errors: parsed.error.flatten(),
                });
            }

            const project = await prisma.project.findFirst({
                where: { id: projectId, userId },
                select: { id: true },
            });

            if (!project) {
                return reply.code(404).send({
                    message: "Project not found",
                });
            }

            const existing = await prisma.webhookEndpoint.findFirst({
                where: {
                    id: endpointId,
                    projectId,
                },
                select: { id: true },
            });

            if (!existing) {
                return reply.code(404).send({
                    message: "Webhook endpoint not found",
                });
            }

            let url: string | undefined;

            if (parsed.data.url !== undefined) {
                try {
                    url = validateWebhookUrl(parsed.data.url);
                } catch (error) {
                    return reply.code(400).send({
                        message: error instanceof Error
                            ? error.message
                            : "Invalid webhook URL",
                    });
                }
            }

            const endpoint = await prisma.webhookEndpoint.update({
                where: { id: endpointId },
                data: {
                    ...(parsed.data.name !== undefined && {
                        name: parsed.data.name,
                    }),
                    ...(url !== undefined && { url }),
                    ...(parsed.data.events !== undefined && {
                        events: parsed.data.events,
                    }),
                    ...(parsed.data.isActive !== undefined && {
                        isActive: parsed.data.isActive,
                    }),
                },
                select: {
                    id: true,
                    name: true,
                    url: true,
                    events: true,
                    isActive: true,
                    createdAt: true,
                    updatedAt: true,
                },
            });

            return reply.send({
                message: "Webhook endpoint updated",
                endpoint,
            });
        }
    );

    // Delete an endpoint.
    fastify.delete(
        "/:projectId/webhook-endpoints/:endpointId",
        async (request, reply) => {
            const { projectId, endpointId } = request.params as {
                projectId: string;
                endpointId: string;
            };

            const userId = request.userId;

            if (!userId) {
                return reply.code(401).send({
                    error: "Unauthorized",
                    message: "Authentication is required.",
                });
            }

            const project = await prisma.project.findFirst({
                where: { id: projectId, userId },
                select: { id: true },
            });

            if (!project) {
                return reply.code(404).send({
                    message: "Project not found",
                });
            }

            const endpoint = await prisma.webhookEndpoint.findFirst({
                where: {
                    id: endpointId,
                    projectId,
                },
                select: { id: true },
            });

            if (!endpoint) {
                return reply.code(404).send({
                    message: "Webhook endpoint not found",
                });
            }

            await prisma.webhookEndpoint.delete({
                where: { id: endpointId },
            });

            return reply.send({
                message: "Webhook endpoint deleted",
            });
        }
    );
};

export default webhookEndpointsRoutes;