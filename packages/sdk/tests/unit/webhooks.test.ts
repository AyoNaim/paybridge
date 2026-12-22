import { describe, expect, it } from "vitest";
import { PayBridgeClient } from "../../src/client.js";

describe("Webhook handling", () => {
    it("exports PayBridgeClient", () => {
        expect(PayBridgeClient).toBeDefined();
    });
});

