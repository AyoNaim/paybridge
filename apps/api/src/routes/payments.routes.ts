/**
 * Authenticated payment orchestration routes (/v1/payments, /v1/transactions, /v1/refunds).
 */

import { FastifyPluginAsync } from "fastify";
import { InitialisePaymentInput } from "@paybridge/sdk";
import { paymentService } from "../services/payment.service.js";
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
    // ------------------------------------------------------------
    // Door 1 – Initialise a payment (persisted via PaymentService)
    // ------------------------------------------------------------
    fastify.post<{ Body: InitialisePaymentInput }>("/initialise", async (request, reply) => {
        const result = await paymentService.initialisePayment(request.body);
        return result;
    });

    // ------------------------------------------------------------
    // Door 2 – Get a transaction
    // ------------------------------------------------------------
    fastify.get<{ Params: TransactionParams; Querystring: TransactionQuery }>("/transaction/:reference", async (request, reply) => {
        const { provider } = request.query;
        const { reference } = request.params;
        const result = await paymentService.verifyTransaction({ provider, reference });
        return result;
    });

    // ------------------------------------------------------------
    // Door 3 – Refund a payment
    // ------------------------------------------------------------
    fastify.post<{ Params: TransactionParams; Body: RefundBody }>("/:reference/refund", async (request, reply) => {
        const { provider, amountMinor, reason } = request.body;
        const result = await paymentService.refundTransaction({
            provider,
            transactionReference: request.params.reference,
            amountMinor,
            reason,
        });
        return result;
    });
};


export default paymentRoutes;
