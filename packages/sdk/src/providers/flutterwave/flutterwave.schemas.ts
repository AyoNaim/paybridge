import { z } from "zod";

const flutterwaveIdSchema = z.union([
    z.number(),
    z.string(),
]);

const flutterwaveCustomerSchema = z
    .object({
        id: flutterwaveIdSchema.optional(),
        name: z.string().nullable().optional(),
        email: z.string().nullable().optional(),
        phone_number: z.string().nullable().optional(),
        created_at: z.string().nullable().optional(),
    })
    .nullable()
    .optional();

const flutterwaveValidationErrorSchema = z.object({
    field_name: z.string(),
    message: z.string(),
});

const flutterwaveStructuredErrorSchema = z.object({
    type: z.string().optional(),
    code: z.union([z.string(), z.number()]).optional(),
    message: z.string().optional(),
    validation_errors: z
        .array(flutterwaveValidationErrorSchema)
        .optional(),
});

export const flutterwaveErrorSchema = z.union([
    z.object({
        status: z.literal("error"),
        message: z.string(),
        data: z.unknown().optional(),
    }),

    z.object({
        status: z.literal("failed"),
        message: z.string().optional(),
        error: flutterwaveStructuredErrorSchema,
    }),

    z.object({
        error_id: z.union([z.string(), z.number()]).optional(),
        status: z.string().optional(),
        message: z.string(),
        code: z.string().optional(),
    }),
]);

export const flutterwaveInitializeResponseSchema = z.object({
    status: z.literal("success"),
    message: z.string(),

    data: z.object({
        link: z.string().url(),
    }),
});

export const flutterwaveTransactionDataSchema = z.object({
    id: flutterwaveIdSchema,

    tx_ref: z.string(),
    flw_ref: z.string().nullable().optional(),

    status: z.string(),

    amount: z.number(),
    currency: z.string(),

    charged_amount: z.number().nullable().optional(),
    amount_settled: z.number().nullable().optional(),

    app_fee: z.number().nullable().optional(),
    merchant_fee: z.number().nullable().optional(),

    processor_response: z.string().nullable().optional(),

    auth_model: z.string().nullable().optional(),
    payment_type: z.string().nullable().optional(),

    narration: z.string().nullable().optional(),

    created_at: z.string().nullable().optional(),

    customer: flutterwaveCustomerSchema,

    meta: z.unknown().optional(),

    device_fingerprint: z.string().nullable().optional(),
    ip: z.string().nullable().optional(),
    account_id: flutterwaveIdSchema.optional(),
});

export const flutterwaveVerifyResponseSchema = z.object({
    status: z.literal("success"),
    message: z.string(),

    data: flutterwaveTransactionDataSchema,
});

// ============================================================
// 5. FLUTTERWAVE REFUND DATA
// ============================================================

export const flutterwaveRefundDataSchema = z.object({
    id: flutterwaveIdSchema,

    account_id: flutterwaveIdSchema.optional(),

    tx_id: flutterwaveIdSchema,

    flw_ref: z.string(),

    wallet_id: flutterwaveIdSchema.optional(),

    amount_refunded: z.number(),

    status: z.string(),

    destination: z.string().nullable().optional(),

    meta: z.unknown().optional(),

    created_at: z.string().nullable().optional(),
});

export const flutterwaveRefundResponseSchema = z.object({
    status: z.literal("success"),
    message: z.string(),

    data: flutterwaveRefundDataSchema,
});

export const flutterwaveWebhookEnvelopeSchema = z.object({
    event: z.string(),
    data: z.unknown(),
});

export const flutterwaveChargeWebhookDataSchema =
    flutterwaveTransactionDataSchema;

export const flutterwaveRefundWebhookDataSchema = z.object({
    id: flutterwaveIdSchema,

    amount_refunded: z.number().optional(),
    AmountRefunded: z.number().optional(),

    status: z.string(),

    flw_ref: z.string().optional(),
    FlwRef: z.string().optional(),

    destination: z.string().nullable().optional(),

    comments: z.string().nullable().optional(),
    comment: z.string().nullable().optional(),

    settlement_id: z.union([
        z.string(),
        z.number(),
    ]).nullable().optional(),

    meta: z.unknown().optional(),

    created_at: z.string().nullable().optional(),
    createdAt: z.string().nullable().optional(),

    updated_at: z.string().nullable().optional(),
    updatedAt: z.string().nullable().optional(),

    tx_id: flutterwaveIdSchema.optional(),
    TransactionId: flutterwaveIdSchema.optional(),

    transaction_id: flutterwaveIdSchema.optional(),

    account_id: flutterwaveIdSchema.optional(),
    AccountId: flutterwaveIdSchema.optional(),

    wallet_id: flutterwaveIdSchema.optional(),
    walletId: flutterwaveIdSchema.optional(),
});

export type FlutterwaveError = z.infer<
    typeof flutterwaveErrorSchema
>;

export type FlutterwaveInitializeResponse = z.infer<
    typeof flutterwaveInitializeResponseSchema
>;

export type FlutterwaveTransactionData = z.infer<
    typeof flutterwaveTransactionDataSchema
>;

export type FlutterwaveVerifyResponse = z.infer<
    typeof flutterwaveVerifyResponseSchema
>;

export type FlutterwaveRefundData = z.infer<
    typeof flutterwaveRefundDataSchema
>;

export type FlutterwaveRefundResponse = z.infer<
    typeof flutterwaveRefundResponseSchema
>;

export type FlutterwaveWebhookEnvelope = z.infer<
    typeof flutterwaveWebhookEnvelopeSchema
>;

export type FlutterwaveChargeWebhookData = z.infer<
    typeof flutterwaveChargeWebhookDataSchema
>;

export type FlutterwaveRefundWebhookData = z.infer<
    typeof flutterwaveRefundWebhookDataSchema
>;
