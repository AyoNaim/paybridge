/**
 * Zod schemas validating raw Paystack API responses and webhook payloads.
 */

import { z } from "zod";

const paystackIdSchema = z.union([z.number(), z.string()]);

const paystackCustomerSchema = z
  .object({
    email: z.string().nullable().optional(),
  })
  .nullable()
  .optional();

const paystackTransactionReferenceSchema = z.union([
  z.number(),
  z.string(),
  z.object({
    id: paystackIdSchema.optional(),
    reference: z.string().optional(),
  }),
]);

export const paystackErrorSchema = z.object({
  status: z.literal(false),
  message: z.string(),
  type: z.string().optional(),
  code: z.string().optional(),
  meta: z
    .object({
      next_step: z.string().optional(),
    })
    .optional(),
});

export const paystackInitializeResponseSchema = z.object({
  status: z.literal(true),
  message: z.string(),
  data: z.object({
    authorization_url: z.string().url(),
    access_code: z.string(),
    reference: z.string(),
  }),
});

export const paystackTransactionDataSchema = z.object({
  id: paystackIdSchema,
  status: z.string(),
  reference: z.string(),
  amount: z.number(),
  currency: z.string(),
  channel: z.string().nullable().optional(),
  fees: z.number().nullable().optional(),
  paid_at: z.string().nullable().optional(),
  created_at: z.string().nullable().optional(),
  gateway_response: z.string().nullable().optional(),
  customer: paystackCustomerSchema,
  metadata: z.unknown().optional(),
});

export const paystackVerifyResponseSchema = z.object({
  status: z.literal(true),
  message: z.string(),
  data: paystackTransactionDataSchema,
});

export const paystackRefundDataSchema = z.object({
  id: paystackIdSchema,
  transaction: paystackTransactionReferenceSchema,
  transaction_reference: z.string().nullable().optional(),
  reference: z.string().nullable().optional(),
  amount: z.number(),
  currency: z.string(),
  status: z.string(),
  customer_note: z.string().nullable().optional(),
  merchant_note: z.string().nullable().optional(),
  refunded_at: z.string().nullable().optional(),
  created_at: z.string().nullable().optional(),
  createdAt: z.string().nullable().optional(),
  updated_at: z.string().nullable().optional(),
});

export const paystackRefundResponseSchema = z.object({
  status: z.literal(true),
  message: z.string(),
  data: paystackRefundDataSchema,
});

export const paystackWebhookEnvelopeSchema = z.object({
  event: z.string(),
  data: z.unknown(),
});

export const paystackChargeWebhookDataSchema = paystackTransactionDataSchema;
export const paystackRefundWebhookDataSchema = paystackRefundDataSchema;

export type PaystackError = z.infer<typeof paystackErrorSchema>;
export type PaystackInitializeResponse = z.infer<
  typeof paystackInitializeResponseSchema
>;
export type PaystackVerifyResponse = z.infer<
  typeof paystackVerifyResponseSchema
>;
export type PaystackRefundResponse = z.infer<
  typeof paystackRefundResponseSchema
>;
export type PaystackWebhookEnvelope = z.infer<
  typeof paystackWebhookEnvelopeSchema
>;
export type PaystackChargeWebhookData = z.infer<
  typeof paystackChargeWebhookDataSchema
>;
export type PaystackRefundWebhookData = z.infer<
  typeof paystackRefundWebhookDataSchema
>;
