/**
 * Authenticated payment orchestration routes (/v1/payments, /v1/transactions, /v1/refunds).
 * Routes are scoped to the authenticated user's projects via projectId.
 */

import { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { InitialisePaymentInput } from "@paybridge/sdk";
import { paymentService } from "../services/payment.service.js";
import { env } from "../config/env.js";

type PaymentProvider = "paystack" | "flutterwave";

const projectQuerySchema = z.object({
    projectId: z.string().min(1),
});

type TransactionParams = {
    reference: string;
};

type TransactionQuery = {
    projectId: string;
    provider: PaymentProvider;
};

type RefundBody = {
    projectId: string;
    provider: PaymentProvider;
    amountMinor?: number;
    reason?: string;
};

export const paymentRoutes: FastifyPluginAsync = async (fastify) => {
    // ------------------------------------------------------------
    // Door 1 – Initialise a payment (persisted via PaymentService)
    // ------------------------------------------------------------
    fastify.post<{ Body: InitialisePaymentInput & { projectId: string } }>(
        "/initialise",
        async (request, reply) => {
            const userId = request.userId;
            const body = request.body as InitialisePaymentInput & {
                projectId: string;
            };

            const isOwner = await paymentService.assertProjectOwnership(
                body.projectId,
                userId,
            );
            if (!isOwner) {
                return reply.code(404).send({
                    error: "Not Found",
                    message: "Project not found.",
                });
            }

            const result = await paymentService.initialisePayment({
                ...body,
                projectId: body.projectId,
            });
            return result;
        },
    );

    // ------------------------------------------------------------
    // Door 2 – Get a transaction
    // ------------------------------------------------------------
    fastify.get<
        { Params: TransactionParams; Querystring: TransactionQuery }
    >("/transaction/:reference", async (request, reply) => {
        const userId = request.userId;
        const { provider } = request.query;
        const { reference } = request.params;

        const isOwner = await paymentService.assertProjectOwnership(
            request.query.projectId,
            userId,
        );
        if (!isOwner) {
            return reply.code(404).send({
                error: "Not Found",
                message: "Project not found.",
            });
        }

        const result = await paymentService.verifyTransaction({
            provider,
            reference,
            projectId: request.query.projectId,
        });
        return result;
    });

    // ------------------------------------------------------------
    // Door 3 – Refund a payment
    // ------------------------------------------------------------
    fastify.post<
        { Params: TransactionParams; Body: RefundBody }
    >("/:reference/refund", async (request, reply) => {
        const userId = request.userId;
        const { provider, amountMinor, reason, projectId } = request.body;

        const isOwner = await paymentService.assertProjectOwnership(
            projectId,
            userId,
        );
        if (!isOwner) {
            return reply.code(404).send({
                error: "Not Found",
                message: "Project not found.",
            });
        }

        const result = await paymentService.refundTransaction({
            provider,
            transactionReference: request.params.reference,
            amountMinor,
            reason,
            projectId,
        });
        return result;
    });
};
