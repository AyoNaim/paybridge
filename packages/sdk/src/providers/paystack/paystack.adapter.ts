import { createHmac } from "node:crypto";
import { PayBridgeError } from "../../errors.js";
import {
    type GetTransactionInput,
    type InitialisePaymentInput,
    type InitialisePaymentResult,
    type PaymentProviderAdapter,
    type Provider,
    type ProviderCapabilities,
    type RefundResult,
    type RefundTransactionInput,
    type TransactionResult,
    type VerifyTransactionInput,
    type VerifyWebhookSignatureInput,
    type NormaliseWebhookEventInput,
    type PayBridgeWebhookEvent,
} from "../../types.js";
import {
    paystackErrorSchema,
    paystackInitializeResponseSchema,
    paystackRefundResponseSchema,
    paystackVerifyResponseSchema,
    paystackWebhookEnvelopeSchema,
    type PaystackChargeWebhookData,
    type PaystackRefundWebhookData,
} from "./paystack.schemas.js";

/**
 * Paystack provider adapter implementing PayBridge's unified adapter contract.
 */
export class PaystackAdapter implements PaymentProviderAdapter {
    public readonly provider: Provider = "paystack";

    public readonly capabilities: ProviderCapabilities = {
        provider: "paystack",
        supportsPartialRefunds: true,
        requiresProviderIdForRefund: false,
        supportsVerifyByReference: true,
    };

    constructor(
        private readonly config: {
            secretKey: string;
            fetch?: typeof globalThis.fetch;
        },
    ) { }

    async initialisePayment(
        input: Omit<InitialisePaymentInput, "provider">,
    ): Promise<InitialisePaymentResult> {
        const response = await this.request(
            "POST",
            "https://api.paystack.co/transaction/initialize",
            {
                amount: input.amountMinor,
                email: input.customerEmail,
                reference: input.reference,
                callback_url: input.callbackUrl,
                metadata: {
                    ...input.metadata,
                    custom_fields: input.customerName
                        ? [{ display_name: "Customer Name", variable_name: "customer_name", value: input.customerName }]
                        : [],
                },
            },
        );

        const result = paystackInitializeResponseSchema.parse(response);

        return {
            provider: this.provider,
            reference: input.reference,
            checkoutUrl: result.data.authorization_url,
            accessCode: result.data.access_code,
            raw: response,
        };
    }

    async verifyTransaction(
        input: Omit<VerifyTransactionInput, "provider">,
    ): Promise<TransactionResult> {
        const response = await this.request(
            "GET",
            `https://api.paystack.co/transaction/verify/${encodeURIComponent(input.reference)}`,
        );

        const result = paystackVerifyResponseSchema.parse(response);
        const data = result.data;

        const transaction: TransactionResult = {
            provider: this.provider,
            reference: data.reference,
            providerTransactionId: data.id.toString(),
            status: this.mapStatus(data.status),
            amountMinor: data.amount,
            currency: data.currency,
            raw: response,
        };

        if (data.fees) transaction.feesMinor = data.fees;
        if (data.channel) transaction.channel = data.channel;
        if (data.customer?.email) transaction.customerEmail = data.customer.email;
        if (data.paid_at) transaction.paidAt = data.paid_at;
        if (data.metadata) transaction.metadata = data.metadata as Record<string, unknown>;

        return transaction;
    }

    async getTransaction(
        input: Omit<GetTransactionInput, "provider">,
    ): Promise<TransactionResult> {
        return this.verifyTransaction(input);
    }

    async refundTransaction(
        input: Omit<RefundTransactionInput, "provider">,
    ): Promise<RefundResult> {
        const response = await this.request(
            "POST",
            "https://api.paystack.co/refund",
            {
                transaction: input.transactionReference,
                amount: input.amountMinor,
                customer_note: input.reason,
            },
        );

        const result = paystackRefundResponseSchema.parse(response);
        const data = result.data;

        const refund: RefundResult = {
            provider: this.provider,
            providerRefundId: data.id.toString(),
            transactionReference: input.transactionReference,
            status: this.mapRefundStatus(data.status),
            amountMinor: data.amount,
            currency: data.currency,
            raw: response,
        };

        if (data.customer_note) refund.reason = data.customer_note;
        if (data.created_at) refund.createdAt = data.created_at;

        return refund;
    }

    verifyWebhookSignature(
        input: Omit<VerifyWebhookSignatureInput, "provider">,
    ): boolean {
        const signature = input.headers["x-paystack-signature"];
        if (!signature || typeof signature !== "string") {
            return false;
        }

        const hmac = createHmac("sha512", this.config.secretKey);
        const expectedSignature = hmac.update(input.rawBody).digest("hex");

        return signature === expectedSignature;
    }

    normaliseWebhookEvent(
        input: Omit<NormaliseWebhookEventInput, "provider">,
    ): PayBridgeWebhookEvent {
        const payload = typeof input.rawBody === "string" ? JSON.parse(input.rawBody) : input.rawBody;
        const envelope = paystackWebhookEnvelopeSchema.parse(payload);
        const occurredAt = new Date().toISOString();

        switch (envelope.event) {
            case "charge.success": {
                const data = envelope.data as PaystackChargeWebhookData;
                const event: PayBridgeWebhookEvent = {
                    type: "payment.succeeded",
                    provider: this.provider,
                    dedupKey: `paystack_charge_${data.id}`,
                    rawEventType: envelope.event,
                    occurredAt: data.paid_at || occurredAt,
                    reference: data.reference,
                    providerTransactionId: data.id.toString(),
                    amountMinor: data.amount,
                    currency: data.currency,
                    raw: payload,
                };
                if (data.customer?.email) event.customerEmail = data.customer.email;
                return event;
            }
            case "refund.processed":
            case "refund.failed": {
                const data = envelope.data as PaystackRefundWebhookData;
                return {
                    type: "refund.updated",
                    provider: this.provider,
                    dedupKey: `paystack_refund_${data.id}`,
                    rawEventType: envelope.event,
                    occurredAt: data.created_at || occurredAt,
                    providerRefundId: data.id.toString(),
                    transactionReference: (data as any).transaction_reference || "unknown",
                    status: this.mapRefundStatus(data.status),
                    amountMinor: data.amount,
                    currency: data.currency,
                    raw: payload,
                };
            }
            default:
                return {
                    type: "provider.unmapped",
                    provider: this.provider,
                    dedupKey: `paystack_unmapped_${occurredAt}`,
                    rawEventType: envelope.event,
                    occurredAt,
                    raw: payload,
                };
        }
    }

    private async request(
        method: string,
        url: string,
        body?: unknown,
    ): Promise<unknown> {
        const fetchFn = this.config.fetch || globalThis.fetch;

        try {
            const response = await fetchFn(url, {
                method,
                headers: {
                    Authorization: `Bearer ${this.config.secretKey}`,
                    "Content-Type": "application/json",
                },
                body: body ? JSON.stringify(body) : null,
            });

            const data = await response.json();

            if (!response.ok) {
                const errorResult = paystackErrorSchema.safeParse(data);
                const message = errorResult.success ? errorResult.data.message : "Paystack request failed";

                throw new PayBridgeError({
                    code: "PROVIDER_API_ERROR",
                    message,
                    provider: "paystack",
                    httpStatus: response.status,
                    details: {
                        raw: data,
                    },
                });
            }

            return data;
        } catch (error) {
            if (error instanceof PayBridgeError) throw error;

            throw new PayBridgeError({
                code: "NETWORK_ERROR",
                message: error instanceof Error ? error.message : "Unknown network error",
                provider: "paystack",
                cause: error,
            });
        }
    }

    private mapStatus(status: string): any {
        switch (status) {
            case "success": return "succeeded";
            case "failed": return "failed";
            case "reversed": return "reversed";
            case "abandoned": return "abandoned";
            default: return "processing";
        }
    }

    private mapRefundStatus(status: string): any {
        switch (status) {
            case "processed": return "succeeded";
            case "failed": return "failed";
            case "pending": return "processing";
            default: return "processing";
        }
    }
}
