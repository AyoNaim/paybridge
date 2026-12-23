import { describe, expect, it } from "vitest";

import {
  PayBridgeError,
  isPayBridgeError,
  type PayBridgeErrorCode,
} from "../../src/errors.js";

describe("PayBridgeError", () => {
  it("sets core properties and name", () => {
    const error = new PayBridgeError({
      code: "VALIDATION_ERROR",
      message: "Invalid payment amount",
      provider: "paystack",
      httpStatus: 400,
      providerCode: "invalid_amount",
      details: { field: "amountMinor" },
    });

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(PayBridgeError);
    expect(error.name).toBe("PayBridgeError");
    expect(error.code).toBe("VALIDATION_ERROR");
    expect(error.message).toBe("Invalid payment amount");
    expect(error.provider).toBe("paystack");
    expect(error.httpStatus).toBe(400);
    expect(error.providerCode).toBe("invalid_amount");
    expect(error.details).toEqual({ field: "amountMinor" });
    expect(error.isRetryable).toBe(false);
  });

  it("leaves optional properties undefined when not provided", () => {
    const error = new PayBridgeError({
      code: "CONFIGURATION_ERROR",
      message: "Missing secret key",
    });

    expect(error.provider).toBeUndefined();
    expect(error.httpStatus).toBeUndefined();
    expect(error.providerCode).toBeUndefined();
    expect(error.details).toBeUndefined();
  });

  it.each<PayBridgeErrorCode>([
    "PROVIDER_UNAVAILABLE",
    "NETWORK_ERROR",
    "RATE_LIMITED",
  ])("marks %s as retryable by default", (code) => {
    const error = new PayBridgeError({ code, message: "Temporary failure" });
    expect(error.isRetryable).toBe(true);
  });

  it.each<PayBridgeErrorCode>([
    "VALIDATION_ERROR",
    "PROVIDER_AUTH_ERROR",
    "TRANSACTION_NOT_FOUND",
    "PROVIDER_API_ERROR",
    "INVALID_PROVIDER_RESPONSE",
    "INVALID_WEBHOOK_SIGNATURE",
    "UNSUPPORTED_CAPABILITY",
    "CONFIGURATION_ERROR",
  ])("marks %s as non-retryable by default", (code) => {
    const error = new PayBridgeError({ code, message: "Non-retryable error" });
    expect(error.isRetryable).toBe(false);
  });

  it("allows explicitly overriding isRetryable", () => {
    const error = new PayBridgeError({
      code: "PROVIDER_API_ERROR",
      message: "Transient gateway rejection",
      isRetryable: true,
    });

    expect(error.isRetryable).toBe(true);
  });

  it("preserves original error cause", () => {
    const rootCause = new Error("Socket hang up");
    const error = new PayBridgeError({
      code: "NETWORK_ERROR",
      message: "Request failed",
      cause: rootCause,
    });

    expect(error.cause).toBe(rootCause);
  });
});

describe("isPayBridgeError", () => {
  it("returns true for PayBridgeError instances", () => {
    const error = new PayBridgeError({
      code: "VALIDATION_ERROR",
      message: "Bad input",
    });

    expect(isPayBridgeError(error)).toBe(true);
  });

  it.each([
    new Error("Regular error"),
    { code: "VALIDATION_ERROR", message: "Fake error" },
    "error string",
    null,
    undefined,
  ])("returns false for non-PayBridgeError value: %s", (value) => {
    expect(isPayBridgeError(value)).toBe(false);
  });
});
