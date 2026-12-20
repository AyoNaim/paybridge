/**
 * Currency normalisation, minor-unit validation, and safe minor/major unit conversions.
 */

import { PayBridgeError } from "./errors.js";

const CURRENCY_DECIMALS: Readonly<Record<string, number>> = {
  XOF: 0,
  XAF: 0,
  JPY: 0,
  RWF: 0,
  UGX: 0,
};

export function normaliseCurrency(currency: string): string {
  const normalised = currency.trim().toUpperCase();

  if (!/^[A-Z]{3}$/.test(normalised)) {
    throw new PayBridgeError({
      code: "VALIDATION_ERROR",
      message: "Currency must be a valid 3-letter ISO code.",
      details: {
        field: "currency",
        received: currency,
      },
    });
  }

  return normalised;
}

export function getCurrencyDecimals(currency: string): number {
  const normalised = normaliseCurrency(currency);
  return CURRENCY_DECIMALS[normalised] ?? 2;
}

export function assertValidMinorAmount(amountMinor: number): void {
  if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
    throw new PayBridgeError({
      code: "VALIDATION_ERROR",
      message: "Amount must be a positive safe integer in minor units.",
      details: {
        field: "amountMinor",
        received: amountMinor,
      },
    });
  }
}

export function minorToMajor(amountMinor: number, currency: string): number {
  assertValidMinorAmount(amountMinor);
  const decimals = getCurrencyDecimals(currency);

  if (decimals === 0) {
    return amountMinor;
  }

  return amountMinor / 10 ** decimals;
}

export function majorToMinor(amountMajor: number, currency: string): number {
  const normalised = normaliseCurrency(currency);

  if (!Number.isFinite(amountMajor) || amountMajor <= 0) {
    throw new PayBridgeError({
      code: "VALIDATION_ERROR",
      message: "Amount must be a positive finite number in major units.",
      details: {
        field: "amountMajor",
        received: amountMajor,
      },
    });
  }

  const decimals = getCurrencyDecimals(normalised);
  const decimalAmount = expandScientificNotation(amountMajor.toString());
  const [wholePart = "", fractionalPart = ""] = decimalAmount.split(".");

  if (fractionalPart.length > decimals) {
    throw new PayBridgeError({
      code: "VALIDATION_ERROR",
      message: `Amount has more decimal places than ${normalised} supports.`,
      details: {
        field: "amountMajor",
        currency: normalised,
        allowedDecimals: decimals,
        receivedDecimals: fractionalPart.length,
      },
    });
  }

  const minorAmountString = wholePart + fractionalPart.padEnd(decimals, "0");
  const amountMinor = Number(minorAmountString);

  if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
    throw new PayBridgeError({
      code: "VALIDATION_ERROR",
      message: "Converted amount exceeds the supported safe integer range.",
      details: {
        field: "amountMajor",
        currency: normalised,
      },
    });
  }

  return amountMinor;
}

/**
 * Extracts a valid 3-letter currency code from an object, or returns a fallback.
 * Useful for handling provider responses that might use different casing or keys.
 */
export function extractCurrency(data: unknown, fallback = "NGN"): string {
  if (data && typeof data === "object") {
    const val = (data as any).currency || (data as any).Currency;
    if (typeof val === "string" && /^[A-Za-z]{3}$/.test(val)) {
      return normaliseCurrency(val);
    }
  }
  return normaliseCurrency(fallback);
}

function expandScientificNotation(value: string): string {
  const [coefficient = "", exponentString] = value.toLowerCase().split("e");

  if (exponentString === undefined) {
    return value;
  }

  const exponent = Number(exponentString);
  if (!Number.isInteger(exponent)) {
    return value;
  }

  const negative = coefficient.startsWith("-");
  const unsigned = negative ? coefficient.slice(1) : coefficient;
  const [whole = "", fractional = ""] = unsigned.split(".");

  const digits = whole + fractional;
  const decimalPosition = whole.length + exponent;

  let result: string;

  if (decimalPosition <= 0) {
    result = `0.${"0".repeat(-decimalPosition)}${digits}`;
  } else if (decimalPosition >= digits.length) {
    result = digits + "0".repeat(decimalPosition - digits.length);
  } else {
    result =
      digits.slice(0, decimalPosition) + "." + digits.slice(decimalPosition);
  }

  return negative ? `-${result}` : result;
}
