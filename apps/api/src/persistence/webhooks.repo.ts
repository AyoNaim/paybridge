import prisma from "./db.js";

export const webhooksRepo = {
    async findPending(limit: number = 10) {
        return prisma.webhookEvent.findMany({
            where: { status: "pending" },
            take: limit,
            orderBy: { createdAt: "asc" },
        });
    },

    async updateStatus(id: string, status: "pending" | "succeeded" | "failed") {
        return prisma.webhookEvent.update({
            where: { id },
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

