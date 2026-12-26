import { PayBridgeWebhookEvent } from "@paybridge/sdk";
import prisma from "../persistence/db.js";

export class WebhookProcessorService {
    async processEvent(event: PayBridgeWebhookEvent, projectId?: string): Promise<void> {
        await prisma.$transaction(async (tx: any) => {
            switch (event.type) {
                case "payment.succeeded": {
                    const where: any = { reference: event.reference };
                    if (projectId !== undefined) {
                        where.projectId = projectId;
                    }
                    await tx.transaction.updateMany({
                        where,
                        data: {
                            status: "succeeded",
                            providerTransactionId: event.providerTransactionId,
                            paidAt: new Date(event.occurredAt),
                        },
                    });
                    break;
                }
                case "payment.failed": {
                    const where: any = { reference: event.reference };
                    if (projectId !== undefined) {
                        where.projectId = projectId;
                    }
                    await tx.transaction.updateMany({
                        where,
                        data: {
                            status: "failed",
                            providerTransactionId: event.providerTransactionId,
                        },
                    });
                    break;
                }
                case "refund.updated": {
                    await tx.refund.updateMany({
                        where: { providerRefundId: event.providerRefundId },
                        data: {
                            status: event.status,
                        },
                    });
                    break;
                }
                case "provider.unmapped": {
                    break;
                }
            }
        });
    }
}

export const webhookProcessorService = new WebhookProcessorService();
