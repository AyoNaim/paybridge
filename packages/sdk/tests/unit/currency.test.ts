import { describe, expect, it } from "vitest";

import {
  normaliseCurrency,
  getCurrencyDecimals,
  assertValidMinorAmount,
  minorToMajor,
  majorToMinor,
} from "../../src/currency.js";
import { PayBridgeError, isPayBridgeError } from "../../src/errors.js";

function expectValidationError(fn: () => unknown): void {
  expect(fn).toThrow(PayBridgeError);

  try {
    fn();
  } catch (error) {
    expect(isPayBridgeError(error)).toBe(true);
    if (isPayBridgeError(error)) {
      expect(error.code).toBe("VALIDATION_ERROR");
    }
  }
}

describe("currency utilities", () => {
  describe("normaliseCurrency", () => {
    it("normalises lowercase currency codes", () => {
      expect(normaliseCurrency("ngn")).toBe("NGN");
    });

    it("trims whitespace", () => {
      expect(normaliseCurrency(" ngn ")).toBe("NGN");
    });

    it.each(["", "   ", "NG", "123", "NGN1"])(
      "rejects invalid currency codes: %s",
      (currency) => {
        expectValidationError(() => normaliseCurrency(currency));
      },
    );
  });

  describe("getCurrencyDecimals", () => {
    it("returns 2 for standard currencies", () => {
      expect(getCurrencyDecimals("NGN")).toBe(2);
      expect(getCurrencyDecimals("USD")).toBe(2);
      expect(getCurrencyDecimals("ghs")).toBe(2);
    });

    it("returns 0 for zero-decimal currencies", () => {
      expect(getCurrencyDecimals("XOF")).toBe(0);
      expect(getCurrencyDecimals("XAF")).toBe(0);
      expect(getCurrencyDecimals("JPY")).toBe(0);
      expect(getCurrencyDecimals("RWF")).toBe(0);
      expect(getCurrencyDecimals("UGX")).toBe(0);
    });
  });

  describe("assertValidMinorAmount", () => {
    it("accepts positive safe integers", () => {
      expect(() => assertValidMinorAmount(1)).not.toThrow();
      expect(() => assertValidMinorAmount(50000)).not.toThrow();
    });

    it.each([0, -500, 10.5, NaN, Infinity, -Infinity, Number.MAX_SAFE_INTEGER + 1])(
      "rejects invalid amounts: %s",
      (amount) => {
        expectValidationError(() => assertValidMinorAmount(amount));
      },
    );
  });

  describe("minorToMajor", () => {
    it("converts NGN minor units to major units", () => {
      expect(minorToMajor(50000, "NGN")).toBe(500);
      expect(minorToMajor(50050, "NGN")).toBe(500.5);
      expect(minorToMajor(5, "ngn")).toBe(0.05);
    });

    it("preserves zero-decimal currencies", () => {
      expect(minorToMajor(500, "XOF")).toBe(500);
    });

    it.each([0, -50, 10.5, NaN])(
      "rejects invalid minor amounts: %s",
      (amount) => {
        expectValidationError(() => minorToMajor(amount, "NGN"));
      },
    );
  });

  describe("majorToMinor", () => {
    it("converts major units to NGN minor units", () => {
      expect(majorToMinor(500, "NGN")).toBe(50000);
      expect(majorToMinor(19.99, "NGN")).toBe(1999);
      expect(majorToMinor(500.5, "NGN")).toBe(50050);
      expect(majorToMinor(0.05, "NGN")).toBe(5);
      expect(majorToMinor(33.33, "NGN")).toBe(3333);
    });

    it("handles scientific notation safely", () => {
      expect(majorToMinor(1e6, "NGN")).toBe(100000000);
      expectValidationError(() => majorToMinor(1e-7, "NGN"));
      expectValidationError(() => majorToMinor(1e21, "NGN"));
    });

    it("rejects unrounded IEEE-754 float noise like 0.1 + 0.2", () => {
      expectValidationError(() => majorToMinor(0.1 + 0.2, "NGN"));
    });

    it("preserves zero-decimal currencies and rejects decimals for them", () => {
      expect(majorToMinor(500, "XOF")).toBe(500);
      expectValidationError(() => majorToMinor(10.5, "XOF"));
    });

    it.each([0, -10, NaN, Infinity, -Infinity])(
      "rejects invalid major amounts: %s",
      (amount) => {
        expectValidationError(() => majorToMinor(amount, "NGN"));
      },
    );

    it("rejects excessive decimal precision and safe-integer overflow", () => {
      expectValidationError(() => majorToMinor(10.999, "NGN"));
      expectValidationError(() =>
        majorToMinor(Number.MAX_SAFE_INTEGER, "NGN"),
      );
    });
  });
});
