import { PayBridgeWebhookEvent } from "@paybridge/sdk";
import prisma from "../persistence/db.js";

export class WebhookProcessorService {
    async processEvent(event: PayBridgeWebhookEvent): Promise<void> {
        await prisma.$transaction(async (tx: any) => {
            switch (event.type) {
                case "payment.succeeded": {
                    await tx.transaction.updateMany({
                        where: { reference: event.reference },
                        data: {
                            status: "succeeded",
                            providerTransactionId: event.providerTransactionId,
                            paidAt: new Date(event.occurredAt),
                        },
                    });
                    break;
                }
                case "payment.failed": {
                    await tx.transaction.updateMany({
                        where: { reference: event.reference },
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

