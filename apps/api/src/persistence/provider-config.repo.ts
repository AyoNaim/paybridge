import prisma from "./db.js";

export async function findProviderConfigByProvider(provider: string, projectId?: string) {
    const where: { provider: string; isActive: boolean; projectId?: string } = {
        provider,
        isActive: true,
    };
    if (projectId !== undefined) {
        where.projectId = projectId;
    }
    return prisma.providerConfig.findFirst({ where });
}
