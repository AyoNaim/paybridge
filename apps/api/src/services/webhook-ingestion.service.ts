import { Provider } from "@paybridge/sdk";
import { paybridge } from "../config/sdk.js";
import prisma from "../persistence/db.js";

export interface IngestWebhookInput {
    provider: Provider;
    rawBody: string | Buffer;
    signature: string;
}

export class WebhookIngestionService {
    async ingest(input: IngestWebhookInput): Promise<void> {
        const { provider, rawBody, signature } = input;

        // 1. Check the Wax Seal (Signature Verification)
        const isValid = paybridge.verifyWebhookSignature({
            provider,
            rawBody,
            headers: {
                // Map the signature into the header format expected by the SDK adapter
                ...(provider === "paystack" ? { "x-paystack-signature": signature } : {}),
                ...(provider === "flutterwave" ? { "verif-hash": signature } : {}),
            },
        });

        if (!isValid) {
            throw new Error(`Invalid webhook signature for provider: ${provider}`);
        }

        // 2. Read and Normalise the Letter
        const event = paybridge.normaliseWebhookEvent({
            provider,
            rawBody,
        });

        // 3. Check if we already have this letter in our inbox (Deduplication)
        // If an event with this dedupKey already exists, we don't insert a duplicate.
        try {
            await prisma.webhookEvent.create({
                data: {
                    provider,
                    payload: event as any,
                    dedupKey: event.dedupKey,
                    status: "pending",
                },
            });
        } catch (error: any) {
            // If it's a unique constraint violation (P2002 in Prisma), it means we already received this event.
            // We can safely ignore it to prevent duplicate processing.
            if (error.code === "P2002") {
                return;
            }
            throw error;
        }
    }
}

export const webhookIngestionService = new WebhookIngestionService();

