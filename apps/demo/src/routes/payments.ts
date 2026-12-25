import type { FastifyPluginAsync } from "fastify";
import { InitialisePaymentInput } from "@paybridge/sdk";
import { PayBridgeError, isPayBridgeError } from "@paybridge/sdk";
import { env } from "../lib/env.js";

function httpStatusForError(error: PayBridgeError): number {
  switch (error.code) {
    case "VALIDATION_ERROR":
    case "INVALID_PROVIDER_RESPONSE":
      return 400;
    case "TRANSACTION_NOT_FOUND":
      return 404;
    case "PROVIDER_AUTH_ERROR":
    case "CONFIGURATION_ERROR":
      return 401;
    case "RATE_LIMITED":
      return 429;
    case "PROVIDER_UNAVAILABLE":
    case "NETWORK_ERROR":
      return 503;
    default:
      return error.httpStatus && error.httpStatus >= 400 && error.httpStatus < 600
        ? error.httpStatus
        : 500;
  }
}

/**
 * Demo payment routes — proxy to the PayBridge API so transactions are persisted.
 */
export const paymentRoutes: FastifyPluginAsync = async (fastify) => {
  // Initialise a payment via PayBridge API
  fastify.post<{ Body: InitialisePaymentInput }>("/payments/initialise", async (request, reply) => {
    try {
      const res = await fetch(`${env.PAYBRIDGE_API_URL}/payments/initialise`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${env.PAYBRIDGE_API_TOKEN}`,
        },
        body: JSON.stringify(request.body),
      });
      const data = await res.json();
      return reply.code(res.status).send(data);
    } catch (err) {
      return reply.code(500).send({ statusCode: 500, message: "Internal Server Error" });
    }
  });

  // Verify a transaction via PayBridge API
  fastify.get<{ Params: { reference: string }; Querystring: { provider?: string } }>(
    "/payments/transaction/:reference",
    async (request, reply) => {
      const { provider } = request.query;
      const { reference } = request.params;

      if (provider !== "paystack" && provider !== "flutterwave") {
        return reply.code(400).send({
          statusCode: 400,
          code: "VALIDATION_ERROR",
          message: "provider must be 'paystack' or 'flutterwave'",
        });
      }

      try {
        const res = await fetch(
          `${env.PAYBRIDGE_API_URL}/payments/transaction/${encodeURIComponent(reference)}?provider=${encodeURIComponent(provider)}`,
          { headers: { Authorization: `Bearer ${env.PAYBRIDGE_API_TOKEN}` } },
        );
        const data = await res.json();
        return reply.code(res.status).send(data);
      } catch (err) {
        return reply.code(500).send({ statusCode: 500, message: "Internal Server Error" });
      }
    },
  );
};
