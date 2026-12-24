import type { FastifyPluginAsync } from "fastify";
import { InitialisePaymentInput } from "@paybridge/sdk";
import { paybridge } from "../lib/paybridge.js";

/**
 * Minimal payment orchestration routes for the demo merchant app.
 */
export const paymentRoutes: FastifyPluginAsync = async (fastify) => {
  // Initialise a payment via PayBridge SDK
  fastify.post<{ Body: InitialisePaymentInput }>("/payments/initialise", async (request, reply) => {
    const result = await paybridge.initialisePayment(request.body);
    return result;
  });

  // Verify a transaction via PayBridge SDK
  fastify.get<{ Params: { reference: string }; Querystring: { provider: "paystack" | "flutterwave" } }>(
    "/payments/transaction/:reference",
    async (request, reply) => {
      const { provider } = request.query;
      const { reference } = request.params;
      const result = await paybridge.verifyTransaction({ provider, reference });
      return result;
    },
  );
};
