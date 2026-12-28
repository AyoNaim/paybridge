import { extractCurrency, majorToMinor } from "../../currency.js";
import {
    flutterwaveWebhookEnvelopeSchema,
    type FlutterwaveChargeWebhookData,
    type FlutterwaveRefundWebhookData,
} from "./flutterwave.schemas.js";
import {
    type PayBridgeWebhookEvent,
    type VerifyWebhookSignatureInput,
    type NormaliseWebhookEventInput,
} from "../../types.js";

/**
 * Validates that a webhook request actually came from Flutterwave.
 * Flutterwave uses a pre-shared Secret Hash.
 */
export function verifyFlutterwaveWebhookSignature(
    input: Omit<VerifyWebhookSignatureInput, "provider">,
    webhookSecretHash: string | undefined,
): boolean {
    const signature = input.headers["verif-hash"];
    if (!signature || typeof signature !== "string") {
        return false;
    }

    return signature === webhookSecretHash;
}

/**
 * Converts a raw Flutterwave webhook event into a standard PayBridge event.
 */
export function normaliseFlutterwaveWebhookEvent(
    input: Omit<NormaliseWebhookEventInput, "provider">,
): PayBridgeWebhookEvent {
    const payload =
        Buffer.isBuffer(input.rawBody)
            ? JSON.parse(input.rawBody.toString("utf8"))
            : typeof input.rawBody === "string"
                ? JSON.parse(input.rawBody)
                : input.rawBody;

    const envelope = flutterwaveWebhookEnvelopeSchema.parse(payload);
    const occurredAt = new Date().toISOString();

    switch (envelope.event) {
        case "charge.completed": {
            const data = envelope.data as FlutterwaveChargeWebhookData;
            const event: PayBridgeWebhookEvent = {
                type: "payment.succeeded",
                provider: "flutterwave",
                dedupKey: `flutterwave_charge_${data.id}`,
                rawEventType: envelope.event,
                occurredAt: data.created_at || occurredAt,
                reference: data.tx_ref,
                providerTransactionId: data.id.toString(),
                amountMinor: majorToMinor(data.amount, data.currency),
                currency: data.currency,
                raw: payload,
            };

            if (data.customer?.email) {
                event.customerEmail = data.customer.email;
            }

            return event;
        }

        case "refund.completed": {
            const data = envelope.data as FlutterwaveRefundWebhookData;
            const currency = extractCurrency(data, "NGN");
            const amountMajor = data.amount_refunded ?? data.AmountRefunded ?? 0;

            const event: PayBridgeWebhookEvent = {
                type: "refund.updated",
                provider: "flutterwave",
                dedupKey: `flutterwave_refund_${data.id}`,
                rawEventType: envelope.event,
                occurredAt: data.created_at || data.createdAt || occurredAt,
                providerRefundId: data.id.toString(),
                transactionReference: data.flw_ref || data.FlwRef || "unknown",
                status: mapFlutterwaveRefundStatus(data.status),
                amountMinor: majorToMinor(amountMajor, currency),
                currency,
                raw: payload,
            };

            return event;
        }

        default:
            return {
                type: "provider.unmapped",
                provider: "flutterwave",
                dedupKey: `flutterwave_unmapped_${occurredAt}`,
                rawEventType: envelope.event,
                occurredAt,
                raw: payload,
            };
    }
}

/**
 * Internal helper to map Flutterwave's refund status to PayBridge's status.
 */
function mapFlutterwaveRefundStatus(status: string): any {
    switch (status.toLowerCase()) {
        case "completed":
        case "successful":
        case "success":
            return "succeeded";
        case "failed":
            return "failed";
        case "pending":
            return "processing";
        default:
            return "processing";
    }
}
