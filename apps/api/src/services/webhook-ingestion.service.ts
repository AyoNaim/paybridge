import { Provider } from "@paybridge/sdk";
import { paybridge } from "../config/sdk.js";
import prisma from "../persistence/db.js";
import { findProviderConfigByProvider } from "../persistence/provider-config.repo.js";

export interface IngestWebhookInput {
    provider: Provider;
    rawBody: string | Buffer;
    signature: string;
    projectId?: string;
}

export class WebhookIngestionService {
    async ingest(input: IngestWebhookInput): Promise<void> {
        const { provider, rawBody, signature, projectId } = input;

        const isValid = paybridge.verifyWebhookSignature({
            provider,
            rawBody,
            headers: {
                ...(provider === "paystack" ? { "x-paystack-signature": signature } : {}),
                ...(provider === "flutterwave" ? { "verif-hash": signature } : {}),
            },
        });

        if (!isValid) {
            throw new Error(`Invalid webhook signature for provider: ${provider}`);
        }

        const event = paybridge.normaliseWebhookEvent({
            provider,
            rawBody,
        });

        const pc = await findProviderConfigByProvider(provider, projectId);
        if (!pc) throw new Error(`No provider config for ${provider}`);

        try {
            await prisma.webhookEvent.create({
                data: {
                    providerConfigId: pc.id,
                    eventType: event.type,
                    payload: event as any,
                    dedupKey: event.dedupKey,
                    status: "pending",
                },
            });
        } catch (error: any) {
            if (error.code === "P2002") {
                return;
            }
            throw error;
        }
    }
}

export const webhookIngestionService = new WebhookIngestionService();
