/**
 * Normalised PayBridge error taxonomy (PayBridgeError and discriminated error codes).
 */

export type Provider = "paystack" | "flutterwave";

export type PayBridgeErrorCode =
    | "VALIDATION_ERROR"
    | "PROVIDER_AUTH_ERROR"
    | "TRANSACTION_NOT_FOUND"
    | "RATE_LIMITED"
    | "PROVIDER_API_ERROR"
    | "PROVIDER_UNAVAILABLE"
    | "NETWORK_ERROR"
    | "INVALID_PROVIDER_RESPONSE"
    | "INVALID_WEBHOOK_SIGNATURE"
    | "UNSUPPORTED_CAPABILITY"
    | "CONFIGURATION_ERROR";

export type PayBridgeErrorDetails = Record<string, unknown> | unknown[];

const RETRYABLE_ERROR_CODES = new Set<PayBridgeErrorCode>([
    "PROVIDER_UNAVAILABLE",
    "NETWORK_ERROR",
    "RATE_LIMITED",
]);

export interface PayBridgeErrorOptions {
    code: PayBridgeErrorCode;
    message: string;
    provider?: Provider | undefined;
    httpStatus?: number | undefined;
    providerCode?: string | undefined;
    details?: PayBridgeErrorDetails | undefined;
    isRetryable?: boolean | undefined;
    cause?: unknown;
}

export class PayBridgeError extends Error {
    readonly code: PayBridgeErrorCode;
    readonly isRetryable: boolean;
    readonly provider?: Provider;
    readonly httpStatus?: number;
    readonly providerCode?: string;
    readonly details?: PayBridgeErrorDetails;

    constructor(options: PayBridgeErrorOptions) {
        super(
            options.message,
            options.cause !== undefined ? { cause: options.cause } : {},
        );

        this.name = "PayBridgeError";
        this.code = options.code;
        this.isRetryable =
            options.isRetryable ?? RETRYABLE_ERROR_CODES.has(options.code);

        if (options.provider !== undefined) {
            this.provider = options.provider;
        }
        if (options.httpStatus !== undefined) {
            this.httpStatus = options.httpStatus;
        }
        if (options.providerCode !== undefined) {
            this.providerCode = options.providerCode;
        }
        if (options.details !== undefined) {
            this.details = options.details;
        }

        Object.setPrototypeOf(this, new.target.prototype);
    }
}

export function isPayBridgeError(error: unknown): error is PayBridgeError {
    return error instanceof PayBridgeError;
}