import type { FastifyPluginAsync } from "fastify";
import { InitialisePaymentInput } from "@paybridge/sdk";
import { PayBridgeError, isPayBridgeError } from "@paybridge/sdk";
import { paybridge } from "../lib/paybridge.js";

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
 * Minimal payment orchestration routes for the demo merchant app.
 */
export const paymentRoutes: FastifyPluginAsync = async (fastify) => {
  // Initialise a payment via PayBridge SDK
  fastify.post<{ Body: InitialisePaymentInput }>("/payments/initialise", async (request, reply) => {
    try {
      const result = await paybridge.initialisePayment(request.body);
      return result;
    } catch (err) {
      if (isPayBridgeError(err)) {
        return reply.code(httpStatusForError(err)).send({
          statusCode: httpStatusForError(err),
          code: err.code,
          message: err.message,
        });
      }
      return reply.code(500).send({ statusCode: 500, message: "Internal Server Error" });
    }
  });

  // Verify a transaction via PayBridge SDK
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
        const result = await paybridge.verifyTransaction({ provider, reference });
        return result;
      } catch (err) {
        if (isPayBridgeError(err)) {
          const status = httpStatusForError(err);
          return reply.code(status).send({
            statusCode: status,
            code: err.code,
            message: err.message,
          });
        }
        return reply.code(500).send({ statusCode: 500, message: "Internal Server Error" });
      }
    },
  );
};
