import { PayBridgeError } from "./errors.js";
import { FlutterwaveAdapter } from "./providers/flutterwave/flutterwave.adapter.js";
import { PaystackAdapter } from "./providers/paystack/paystack.adapter.js";
import {
    type GetTransactionInput,
    type InitialisePaymentInput,
    type InitialisePaymentResult,
    type PayBridgeConfig,
    type PaymentProviderAdapter,
    type Provider,
    type RefundResult,
    type RefundTransactionInput,
    type TransactionResult,
    type VerifyTransactionInput,
    type VerifyWebhookSignatureInput,
    type NormaliseWebhookEventInput,
    type PayBridgeWebhookEvent,
} from "./types.js";

export class PayBridgeClient {
    /**
     * Internal cache for adapters so we only create them once.
     */
    private readonly adapters = new Map<Provider, PaymentProviderAdapter>();

    constructor(private readonly config: PayBridgeConfig) { }

    async initialisePayment(
        input: InitialisePaymentInput,
    ): Promise<InitialisePaymentResult> {
        const adapter = this.getAdapter(input.provider);
        return adapter.initialisePayment(input);
    }

    async verifyTransaction(
        input: VerifyTransactionInput,
    ): Promise<TransactionResult> {
        const adapter = this.getAdapter(input.provider);
        return adapter.verifyTransaction(input);
    }

    /**
     * Fetches full transaction details.
     */
    async getTransaction(input: GetTransactionInput): Promise<TransactionResult> {
        const adapter = this.getAdapter(input.provider);
        return adapter.getTransaction(input);
    }

    /**
     * Initiates a refund for a transaction.
     */
    async refundTransaction(
        input: RefundTransactionInput,
    ): Promise<RefundResult> {
        const adapter = this.getAdapter(input.provider);
        return adapter.refundTransaction(input);
    }

    /**
     * Validates the signature of an incoming webhook.
     * This is synchronous because it uses cryptographic hash comparison.
     */
    verifyWebhookSignature(input: VerifyWebhookSignatureInput): boolean {
        const adapter = this.getAdapter(input.provider);
        return adapter.verifyWebhookSignature(input);
    }

    /**
     * Normalises a raw provider webhook event into a standard PayBridge event.
     */
    normaliseWebhookEvent(input: NormaliseWebhookEventInput): PayBridgeWebhookEvent {
        const adapter = this.getAdapter(input.provider);
        return adapter.normaliseWebhookEvent(input);
    }

    /**
     * Internal helper to retrieve or create the correct adapter for a provider.
     */
    private getAdapter(provider: Provider): PaymentProviderAdapter {
        const cached = this.adapters.get(provider);
        if (cached) return cached;

        let adapter: PaymentProviderAdapter;

        switch (provider) {
            case "paystack": {
                const pConfig = this.config.providers?.paystack;
                if (!pConfig?.secretKey) {
                    throw new PayBridgeError({
                        code: "CONFIGURATION_ERROR",
                        message: "Paystack secret key is not configured.",
                    });
                }

                const adapterOptions: any = { secretKey: pConfig.secretKey };
                if (this.config.fetch) adapterOptions.fetch = this.config.fetch;

                adapter = new PaystackAdapter(adapterOptions);
                break;
            }

            case "flutterwave": {
                const pConfig = this.config.providers?.flutterwave;
                if (!pConfig?.secretKey) {
                    throw new PayBridgeError({
                        code: "CONFIGURATION_ERROR",
                        message: "Flutterwave secret key is not configured.",
                    });
                }

                const adapterOptions: any = { secretKey: pConfig.secretKey };
                if (pConfig.webhookSecretHash) adapterOptions.webhookSecretHash = pConfig.webhookSecretHash;
                if (this.config.fetch) adapterOptions.fetch = this.config.fetch;

                adapter = new FlutterwaveAdapter(adapterOptions);
                break;
            }

            default: {
                throw new PayBridgeError({
                    code: "CONFIGURATION_ERROR",
                    message: `Unsupported provider: ${provider}`,
                });
            }
        }

        this.adapters.set(provider, adapter);
        return adapter;
    }
}
