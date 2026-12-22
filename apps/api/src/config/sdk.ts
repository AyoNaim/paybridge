import { PayBridgeClient } from "@paybridge/sdk";
import { env } from "./env.js";

/**
 * Shared SDK client instance configured with environment secrets.
 */
export const paybridge = new PayBridgeClient({
    providers: {
        paystack: {
            secretKey: env.PAYSTACK_SECRET_KEY,
        },
        flutterwave: {
            secretKey: env.FLUTTERWAVE_SECRET_KEY,
            webhookSecretHash: env.FLUTTERWAVE_WEBHOOK_SECRET,
        },
    },
});

