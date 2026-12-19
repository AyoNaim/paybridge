/**
 * Public normalised payment domain types, discriminated unions, and internal provider adapter contract.
 */

import type { Provider } from "./errors.js";

export type { Provider };

export type TransactionStatus =
  | "pending"
  | "processing"
  | "succeeded"
  | "failed"
  | "abandoned"
  | "reversed";

export type RefundStatus = "pending" | "processing" | "succeeded" | "failed";

export interface Money {
  amountMinor: number;
  currency: string;
}

export interface PaystackProviderConfig {
  secretKey: string;
}

export interface FlutterwaveProviderConfig {
  secretKey: string;
  webhookSecretHash?: string | undefined;
}

export interface PayBridgeConfig {
  providers?: {
    paystack?: PaystackProviderConfig | undefined;
    flutterwave?: FlutterwaveProviderConfig | undefined;
  } | undefined;
  timeoutMs?: number | undefined;
  fetch?: typeof globalThis.fetch | undefined;
}

export interface InitialisePaymentInput extends Money {
  provider: Provider;
  reference: string;
  customerEmail: string;
  customerName?: string | undefined;
  callbackUrl?: string | undefined;
  metadata?: Record<string, unknown> | undefined;
}

export interface InitialisePaymentResult {
  provider: Provider;
  reference: string;
  checkoutUrl: string;
  providerReference?: string;
  accessCode?: string;
  raw: unknown;
}

export interface VerifyTransactionInput {
  provider: Provider;
  reference: string;
  providerTransactionId?: string | undefined;
}

export type GetTransactionInput = VerifyTransactionInput;

export interface TransactionResult extends Money {
  provider: Provider;
  reference: string;
  providerTransactionId: string;
  providerReference?: string;
  status: TransactionStatus;
  feesMinor?: number;
  channel?: string;
  customerEmail?: string;
  paidAt?: string;
  metadata?: Record<string, unknown>;
  raw: unknown;
}

export interface RefundTransactionInput {
  provider: Provider;
  transactionReference: string;
  providerTransactionId?: string | undefined;
  amountMinor?: number | undefined;
  reason?: string | undefined;
}

export interface RefundResult extends Money {
  provider: Provider;
  providerRefundId: string;
  transactionReference: string;
  status: RefundStatus;
  reason?: string;
  createdAt?: string;
  raw: unknown;
}

export interface ProviderCapabilities {
  provider: Provider;
  supportsPartialRefunds: boolean;
  requiresProviderIdForRefund: boolean;
  supportsVerifyByReference: boolean;
}

export type WebhookHeaders = Record<string, string | string[] | undefined>;

export interface VerifyWebhookSignatureInput {
  provider: Provider;
  rawBody: string | Buffer;
  headers: WebhookHeaders;
}

export interface NormaliseWebhookEventInput {
  provider: Provider;
  rawBody: string | Buffer;
}

export interface PayBridgeWebhookEventBase {
  provider: Provider;
  dedupKey: string;
  rawEventType: string;
  occurredAt: string;
  raw: unknown;
}

export interface WebhookPaymentDetails extends Money {
  reference: string;
  providerTransactionId: string;
  customerEmail?: string;
}

export interface PaymentSucceededEvent
  extends PayBridgeWebhookEventBase,
    WebhookPaymentDetails {
  type: "payment.succeeded";
}

export interface PaymentFailedEvent
  extends PayBridgeWebhookEventBase,
    WebhookPaymentDetails {
  type: "payment.failed";
  failureReason?: string;
}

export interface RefundUpdatedEvent extends PayBridgeWebhookEventBase, Money {
  type: "refund.updated";
  providerRefundId: string;
  transactionReference: string;
  status: RefundStatus;
}

export interface ProviderUnmappedEvent extends PayBridgeWebhookEventBase {
  type: "provider.unmapped";
}

export type PayBridgeWebhookEvent =
  | PaymentSucceededEvent
  | PaymentFailedEvent
  | RefundUpdatedEvent
  | ProviderUnmappedEvent;

export interface PaymentProviderAdapter {
  readonly provider: Provider;
  readonly capabilities: ProviderCapabilities;

  initialisePayment(
    input: Omit<InitialisePaymentInput, "provider">,
  ): Promise<InitialisePaymentResult>;

  verifyTransaction(
    input: Omit<VerifyTransactionInput, "provider">,
  ): Promise<TransactionResult>;

  getTransaction(
    input: Omit<GetTransactionInput, "provider">,
  ): Promise<TransactionResult>;

  refundTransaction(
    input: Omit<RefundTransactionInput, "provider">,
  ): Promise<RefundResult>;

  verifyWebhookSignature(
    input: Omit<VerifyWebhookSignatureInput, "provider">,
  ): boolean;

  normaliseWebhookEvent(
    input: Omit<NormaliseWebhookEventInput, "provider">,
  ): PayBridgeWebhookEvent;
}
