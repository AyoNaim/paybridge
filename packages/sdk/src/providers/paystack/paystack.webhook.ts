import { createHmac } from "node:crypto";
import {
    paystackWebhookEnvelopeSchema,
    type PaystackChargeWebhookData,
    type PaystackRefundWebhookData,
} from "./paystack.schemas.js";
import {
    type PayBridgeWebhookEvent,
    type VerifyWebhookSignatureInput,
    type NormaliseWebhookEventInput,
} from "../../types.js";

/**
 * Validates that a webhook request actually came from Paystack.
 * Paystack signs its payloads using HMAC-SHA512 on the raw body.
 */
export function verifyPaystackWebhookSignature(
    input: Omit<VerifyWebhookSignatureInput, "provider">,
    secretKey: string,
): boolean {
    const signature = input.headers["x-paystack-signature"];
    if (!signature || typeof signature !== "string") {
        return false;
    }

    const hmac = createHmac("sha512", secretKey);
    const expectedSignature = hmac.update(input.rawBody).digest("hex");

    return signature === expectedSignature;
}

/**
 * Converts a raw Paystack webhook event into a standard PayBridge event.
 */
export function normalisePaystackWebhookEvent(
    input: Omit<NormaliseWebhookEventInput, "provider">,
): PayBridgeWebhookEvent {


    console.log("[SDK INPUT]", {
        isBuffer: Buffer.isBuffer(input.rawBody),
        type: typeof input.rawBody,
        constructor: (input.rawBody as any)?.constructor?.name,
    });

    const rawBody = input.rawBody;

    const payload = Buffer.isBuffer(rawBody)
        ? JSON.parse(rawBody.toString("utf8"))
        : typeof rawBody === "string"
            ? JSON.parse(rawBody)
            : rawBody;

    console.log("[SDK PARSED PAYLOAD]", {
        type: typeof payload,
        isBuffer: Buffer.isBuffer(payload),
        keys: payload && typeof payload === "object"
            ? Object.keys(payload)
            : [],
        event: (payload as any)?.event,
    });

    const envelope = paystackWebhookEnvelopeSchema.parse(payload);

    const occurredAt = new Date().toISOString();

    switch (envelope.event) {
        case "charge.success": {
            const data = envelope.data as PaystackChargeWebhookData;
            const event: PayBridgeWebhookEvent = {
                type: "payment.succeeded",
                provider: "paystack",
                dedupKey: `paystack_charge_${data.id}`,
                rawEventType: envelope.event,
                occurredAt: data.paid_at || occurredAt,
                reference: data.reference,
                providerTransactionId: data.id.toString(),
                amountMinor: data.amount,
                currency: data.currency,
                raw: payload,
            };

            if (data.customer?.email) {
                event.customerEmail = data.customer.email;
            }

            return event;
        }

        case "refund.processed":
        case "refund.failed": {
            const data = envelope.data as PaystackRefundWebhookData;
            return {
                type: "refund.updated",
                provider: "paystack",
                dedupKey: `paystack_refund_${data.id}`,
                rawEventType: envelope.event,
                occurredAt: data.created_at || occurredAt,
                providerRefundId: data.id.toString(),
                transactionReference: (data as any).transaction_reference || "unknown",
                status: mapPaystackRefundStatus(data.status),
                amountMinor: data.amount,
                currency: data.currency,
                raw: payload,
            };
        }

        default:
            return {
                type: "provider.unmapped",
                provider: "paystack",
                dedupKey: `paystack_unmapped_${occurredAt}`,
                rawEventType: envelope.event,
                occurredAt,
                raw: payload,
            };
    }
}

/**
 * Internal helper to map Paystack's refund status to PayBridge's status.
 */
function mapPaystackRefundStatus(status: string): any {
    switch (status) {
        case "processed":
            return "succeeded";
        case "failed":
            return "failed";
        case "pending":
            return "processing";
        default:
            return "processing";
    }
}
