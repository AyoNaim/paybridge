import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from "fastify";
import { z } from "zod";

import prisma from "../persistence/db.js";

const createProjectSchema = z.object({
    name: z.string().trim().min(1).max(100),
    description: z.string().trim().max(500).optional(),
}).strict();

const updateProjectSchema = z.object({
    name: z.string().trim().min(1).max(100).optional(),
    description: z.string().trim().max(500).nullable().optional(),
}).strict().refine(
    (data) => data.name !== undefined || data.description !== undefined,
    { message: "At least one field must be provided." },
);

const projectParamsSchema = z.object({
    id: z.string().min(1),
});

type ProjectParams = z.infer<typeof projectParamsSchema>;

function getUserId(request: FastifyRequest, reply: FastifyReply
): string | null {
    if (!request.userId) {
        void reply.code(401).send({
            error: "Unauthorized",
            message: "A valid authenticated session is required.",
        });

        return null;
    }

    return request.userId;
}

export const projectRoutes: FastifyPluginAsync = async (fastify) => {
    // Create a project
    fastify.post<{ Body: z.infer<typeof createProjectSchema> }>(
        "/",
        async (request, reply) => {
            const userId = getUserId(request, reply);
            if (!userId) return;

            const parsed = createProjectSchema.safeParse(request.body);

            if (!parsed.success) {
                return reply.code(400).send({
                    error: "Validation Error",
                    message: "Invalid project details.",
                    details: parsed.error.flatten(),
                });
            }

            const existing = await prisma.project.findFirst({
                where: {
                    userId,
                    name: parsed.data.name,
                    archivedAt: null,
                },
            });

            if (existing) {
                return reply.code(409).send({
                    error: "Conflict",
                    message: `A project named '${parsed.data.name}' already exists.`,
                });
            }

            const project = await prisma.project.create({
                data: {
                    name: parsed.data.name,
                    description: parsed.data.description || null,
                    userId,
                },
                select: {
                    id: true,
                    name: true,
                    description: true,
                    isActive: true,
                    archivedAt: true,
                    createdAt: true,
                    updatedAt: true,
                },
            });

            return reply.code(201).send({ data: project });
        },
    );

    // List the authenticated user's projects (active and archived)
    fastify.get(
        "/",
        async (request, reply) => {
            const userId = getUserId(request, reply);
            if (!userId) return;

            const allProjects = await prisma.project.findMany({
                where: {
                    userId,
                },
                select: {
                    id: true,
                    name: true,
                    description: true,
                    isActive: true,
                    archivedAt: true,
                    createdAt: true,
                    updatedAt: true,
                },
                orderBy: {
                    createdAt: "desc",
                },
            });

            // Default project: the first active project, or the first project overall
            const defaultProject = await prisma.project.findFirst({
                where: {
                    userId,
                    archivedAt: null,
                    isActive: true,
                },
                select: {
                    id: true,
                    name: true,
                    description: true,
                    isActive: true,
                    archivedAt: true,
                    createdAt: true,
                    updatedAt: true,
                },
            });

            return reply.send({ data: allProjects, defaultProject });
        },
    );

    // Get one project
    fastify.get<{ Params: ProjectParams }>(
        "/:id",
        async (request, reply) => {
            const userId = getUserId(request, reply);
            if (!userId) return;

            const params = projectParamsSchema.safeParse(request.params);

            if (!params.success) {
                return reply.code(400).send({
                    error: "Validation Error",
                    message: "Invalid project ID.",
                });
            }

            const project = await prisma.project.findFirst({
                where: {
                    id: params.data.id,
                    userId,
                    archivedAt: null,
                    isActive: true,
                },
                select: {
                    id: true,
                    name: true,
                    description: true,
                    isActive: true,
                    archivedAt: true,
                    createdAt: true,
                    updatedAt: true,
                },
            });

            if (!project) {
                return reply.code(404).send({
                    error: "Not Found",
                    message: "Project not found.",
                });
            }

            return reply.send({ data: project });
        },
    );

    // Update a project
    fastify.patch<{
        Params: ProjectParams;
        Body: z.infer<typeof updateProjectSchema>;
    }>(
        "/:id",
        async (request, reply) => {
            const userId = getUserId(request, reply);
            if (!userId) return;

            const params = projectParamsSchema.safeParse(request.params);
            const body = updateProjectSchema.safeParse(request.body);

            if (!params.success || !body.success) {
                return reply.code(400).send({
                    error: "Validation Error",
                    message: "Invalid project ID or update details.",
                    details: !body.success
                        ? body.error.flatten()
                        : undefined,
                });
            }

            const { name, description } = body.data;

            const result = await prisma.project.updateMany({
                where: {
                    id: params.data.id,
                    userId,
                    archivedAt: null,
                    isActive: true,
                },
                data: {
                    ...(name !== undefined && { name }),
                    ...(description !== undefined && {
                        description: description?.trim() || null,
                    }),
                },
            });

            if (result.count === 0) {
                return reply.code(404).send({
                    error: "Not Found",
                    message: "Project not found.",
                });
            }

            const project = await prisma.project.findFirst({
                where: {
                    id: params.data.id,
                    userId,
                },
                select: {
                    id: true,
                    name: true,
                    description: true,
                    isActive: true,
                    archivedAt: true,
                    createdAt: true,
                    updatedAt: true,
                },
            });

            return reply.send({ data: project });
        },
    );

    // Archive a project instead of permanently deleting it
    fastify.delete<{ Params: ProjectParams }>(
        "/:id",
        async (request, reply) => {
            const userId = getUserId(request, reply);
            if (!userId) return;

            const params = projectParamsSchema.safeParse(request.params);

            if (!params.success) {
                return reply.code(400).send({
                    error: "Validation Error",
                    message: "Invalid project ID.",
                });
            }

            const result = await prisma.project.updateMany({
                where: {
                    id: params.data.id,
                    userId,
                    archivedAt: null,
                    isActive: true,
                },
                data: {
                    isActive: false,
                    archivedAt: new Date(),
                },
            });

            if (result.count === 0) {
                return reply.code(404).send({
                    error: "Not Found",
                    message: "Project not found.",
                });
            }

            return reply.send({
                message: "Project archived successfully.",
            });
        },
    );
};