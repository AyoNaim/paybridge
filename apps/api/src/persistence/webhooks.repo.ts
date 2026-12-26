import prisma from "./db.js";

export const webhooksRepo = {
    async findPending(limit: number = 10, projectId?: string) {
        const where: { status: string; projectId?: string } = { status: "pending" };
        if (projectId !== undefined) {
            where.projectId = projectId;
        }
        return prisma.webhookEvent.findMany({
            where,
            take: limit,
            orderBy: { createdAt: "asc" },
        });
    },

    async updateStatus(id: string, status: "pending" | "succeeded" | "failed", projectId?: string) {
        const where: { id: string; projectId?: string } = { id };
        if (projectId !== undefined) {
            where.projectId = projectId;
        }
        return prisma.webhookEvent.update({
            where,
            data: { status },
        });
    },

    async createAttempt(data: { webhookEventId: string; responseStatus?: number; error?: string; attemptNumber?: number }) {
        return prisma.webhookAttempt.create({
            data: {
                webhookEventId: data.webhookEventId,
                attemptNumber: data.attemptNumber ?? 1,
                ...(data.responseStatus !== undefined && {
                    responseStatus: data.responseStatus,
                }),
                ...(data.error !== undefined && { error: data.error }),
            },
        });
    },
};
