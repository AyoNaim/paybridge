/**
 * Authenticated payment orchestration routes (/v1/payments, /v1/transactions, /v1/refunds).
 */

import { FastifyPluginAsync } from "fastify";
import { PayBridgeClient } from "@paybridge/sdk";
import { InitialisePaymentInput, RefundTransactionInput } from "@paybridge/sdk";
import { env } from "../config/env.js";

type PaymentProvider = "paystack" | "flutterwave";

type TransactionParams = {
    reference: string;
};

type TransactionQuery = {
    provider: PaymentProvider;
};

type RefundBody = {
    provider: PaymentProvider;
    amountMinor?: number;
    reason?: string;
};

export const paymentRoutes: FastifyPluginAsync = async (fastify) => {
    // Initialise a single SDK client with both providers' secret keys.
    const client = new PayBridgeClient({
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

    // ------------------------------------------------------------
    // Door 1 – Initialise a payment
    // ------------------------------------------------------------
    fastify.post<{ Body: InitialisePaymentInput }>("/initialise", async (request, reply) => {
        const result = await client.initialisePayment(request.body);
        return result;
    });

    // ------------------------------------------------------------
    // Door 2 – Get a transaction
    // ------------------------------------------------------------
    fastify.get<{ Params: TransactionParams; Querystring: TransactionQuery }>("/transaction/:reference", async (request, reply) => {
        const { provider } = request.query;
        const { reference } = request.params;
        const result = await client.getTransaction({ provider, reference });
        return result;
    });

    // ------------------------------------------------------------
    // Door 3 – Refund a payment
    // ------------------------------------------------------------
    fastify.post<{ Params: TransactionParams; Body: RefundBody }>("/:reference/refund", async (request, reply) => {
        const { provider, amountMinor, reason } = request.body;
        const refundInput: RefundTransactionInput = {
            provider,
            transactionReference: request.params.reference,
            amountMinor,
            reason,
        };
        const result = await client.refundTransaction(refundInput);
        return result;
    });
};

export default paymentRoutes;
