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