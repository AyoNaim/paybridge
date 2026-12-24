import { PayBridgeClient } from "@paybridge/sdk";
import { env } from "./env.js";

/**
 * Shared PayBridge SDK client instance for the demo merchant app.
 * Configured from environment variables.
 */
export const paybridge = new PayBridgeClient({
  providers: {
    paystack: {
      secretKey: env.PAYSTACK_SECRET_KEY,
    },
    flutterwave: {
      secretKey: env.FLUTTERWAVE_SECRET_KEY,
      webhookSecretHash: env.FLUTTERWAVE_WEBHOOK_SECRET_HASH,
    },
  },
});
