import prisma from "./db.js";

export async function findProviderConfigByProvider(provider: string) {
    return prisma.providerConfig.findFirst({
        where: { provider, isActive: true },
    });
}
