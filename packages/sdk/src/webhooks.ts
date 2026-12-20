import { PayBridgeError } from "./errors.js";
import { verifyPaystackWebhookSignature, normalisePaystackWebhookEvent } from "./providers/paystack/paystack.webhook.js";
import { verifyFlutterwaveWebhookSignature, normaliseFlutterwaveWebhookEvent } from "./providers/flutterwave/flutterwave.webhook.js";
import type {
    VerifyWebhookSignatureInput,
    PayBridgeWebhookEvent,
    NormaliseWebhookEventInput,
} from "./types.js";

/**
 * Validates the signature of an incoming webhook from any supported provider.
 * 
 * @param input - The raw body and headers of the webhook request.
 * @param secret - The secret key (Paystack) or secret hash (Flutterwave) used for verification.
 */
export function verifySignature(
    input: VerifyWebhookSignatureInput,
    secret: string,
): boolean {
    switch (input.provider) {
        case "paystack":
            return verifyPaystackWebhookSignature(input, secret);
        case "flutterwave":
            return verifyFlutterwaveWebhookSignature(input, secret);
        default:
            throw new PayBridgeError({
                code: "CONFIGURATION_ERROR",
                message: `Unsupported webhook provider: ${input.provider}`,
            });
    }
}

/**
 * Normalises a raw provider webhook event into a standard PayBridge event.
 * 
 * @param input - The raw body of the webhook and the provider type.
 */
export function normaliseWebhookEvent(
    input: NormaliseWebhookEventInput,
): PayBridgeWebhookEvent {
    switch (input.provider) {
        case "paystack":
            return normalisePaystackWebhookEvent(input);
        case "flutterwave":
            return normaliseFlutterwaveWebhookEvent(input);
        default:
            throw new PayBridgeError({
                code: "CONFIGURATION_ERROR",
                message: `Unsupported webhook provider: ${input.provider}`,
            });
    }
}
