import { PayBridgeError } from "../../errors.js";
import { minorToMajor, majorToMinor } from "../../currency.js";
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
    flutterwaveErrorSchema,
    flutterwaveInitializeResponseSchema,
    flutterwaveRefundResponseSchema,
    flutterwaveVerifyResponseSchema,
} from "./flutterwave.schemas.js";
import {
    verifyFlutterwaveWebhookSignature,
    normaliseFlutterwaveWebhookEvent,
} from "./flutterwave.webhook.js";

/**
 * Flutterwave provider adapter implementing PayBridge's unified adapter contract.
 */
export class FlutterwaveAdapter implements PaymentProviderAdapter {
    public readonly provider: Provider = "flutterwave";

    public readonly capabilities: ProviderCapabilities = {
        provider: "flutterwave",
        supportsPartialRefunds: true,
        requiresProviderIdForRefund: true,
        supportsVerifyByReference: true,
    };

    constructor(
        private readonly config: {
            secretKey: string;
            webhookSecretHash?: string;
            fetch?: typeof globalThis.fetch;
        },
    ) { }

    async initialisePayment(
        input: Omit<InitialisePaymentInput, "provider">,
    ): Promise<InitialisePaymentResult> {
        const amountMajor = minorToMajor(input.amountMinor, input.currency);

        const response = await this.request(
            "POST",
            "https://api.flutterwave.com/v3/payments",
            {
                tx_ref: input.reference,
                amount: amountMajor,
                currency: input.currency,
                redirect_url: input.callbackUrl,
                customer: {
                    email: input.customerEmail,
                    name: input.customerName,
                },
                meta: input.metadata,
            },
        );

        const result = flutterwaveInitializeResponseSchema.parse(response);

        return {
            provider: this.provider,
            reference: input.reference,
            checkoutUrl: result.data.link,
            raw: response,
        };
    }

    async verifyTransaction(
        input: Omit<VerifyTransactionInput, "provider">,
    ): Promise<TransactionResult> {
        const url = input.providerTransactionId
            ? `https://api.flutterwave.com/v3/transactions/${input.providerTransactionId}/verify`
            : `https://api.flutterwave.com/v3/transactions/verify_by_reference?tx_ref=${encodeURIComponent(input.reference)}`;

        const response = await this.request("GET", url);
        const result = flutterwaveVerifyResponseSchema.parse(response);
        const data = result.data;

        const transaction: TransactionResult = {
            provider: this.provider,
            reference: data.tx_ref,
            providerTransactionId: data.id.toString(),
            status: this.mapStatus(data.status),
            amountMinor: majorToMinor(data.amount, data.currency),
            currency: data.currency,
            raw: response,
        };

        if (data.app_fee) transaction.feesMinor = majorToMinor(data.app_fee, data.currency);
        if (data.payment_type) transaction.channel = data.payment_type;
        if (data.customer?.email) transaction.customerEmail = data.customer.email;
        if (data.created_at) transaction.paidAt = data.created_at;
        if (data.meta) transaction.metadata = data.meta as Record<string, unknown>;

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
        if (!input.providerTransactionId) {
            throw new PayBridgeError({
                code: "VALIDATION_ERROR",
                message: "Flutterwave requires the providerTransactionId for refunds.",
                provider: "flutterwave",
            });
        }

        const transaction = await this.getTransaction({
            reference: input.transactionReference,
            providerTransactionId: input.providerTransactionId,
        });

        const body: Record<string, any> = {};
        if (input.amountMinor) {
            body.amount = minorToMajor(input.amountMinor, transaction.currency);
        }

        const response = await this.request(
            "POST",
            `https://api.flutterwave.com/v3/transactions/${input.providerTransactionId}/refund`,
            body,
        );

        const result = flutterwaveRefundResponseSchema.parse(response);
        const data = result.data;

        const refund: RefundResult = {
            provider: this.provider,
            providerRefundId: data.id.toString(),
            transactionReference: input.transactionReference,
            status: this.mapRefundStatus(data.status),
            amountMinor: majorToMinor(data.amount_refunded, transaction.currency),
            currency: transaction.currency,
            raw: response,
        };

        if (data.created_at) refund.createdAt = data.created_at;

        return refund;
    }

    verifyWebhookSignature(
        input: Omit<VerifyWebhookSignatureInput, "provider">,
    ): boolean {
        return verifyFlutterwaveWebhookSignature(input, this.config.webhookSecretHash);
    }

    normaliseWebhookEvent(
        input: Omit<NormaliseWebhookEventInput, "provider">,
    ): PayBridgeWebhookEvent {
        return normaliseFlutterwaveWebhookEvent(input);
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
                const errorResult = flutterwaveErrorSchema.safeParse(data);
                const message = errorResult.success
                    ? ((errorResult.data as any).message ?? "Flutterwave request failed")
                    : "Flutterwave request failed";

                const lowerMessage = typeof message === "string" ? message.toLowerCase() : "";
                const isNotFound =
                    response.status === 404 ||
                    lowerMessage.includes("no transaction was found");

                throw new PayBridgeError({
                    code: isNotFound ? "TRANSACTION_NOT_FOUND" : "PROVIDER_API_ERROR",
                    message,
                    provider: "flutterwave",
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
                provider: "flutterwave",
                cause: error,
            });
        }
    }

    private mapStatus(status: string): any {
        switch (status.toLowerCase()) {
            case "successful":
            case "success": return "succeeded";
            case "failed": return "failed";
            default: return "processing";
        }
    }

    private mapRefundStatus(status: string): any {
        switch (status.toLowerCase()) {
            case "completed":
            case "successful":
            case "success": return "succeeded";
            case "failed": return "failed";
            case "pending": return "processing";
            default: return "processing";
        }
    }
}
