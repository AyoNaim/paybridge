import { createHmac } from "node:crypto";
import type { Prisma } from "@prisma/client";
import prisma from "../persistence/db.js";

const MAX_ATTEMPTS = 5;
const REQUEST_TIMEOUT_MS = 10_000;
const MAX_RESPONSE_LENGTH = 10_000;

const RETRY_DELAYS_MS = [
    5_000,
    30_000,
    120_000,
    600_000,
    1_800_000,
];

interface ClaimedDelivery {
    id: string;
}

interface DeliveryResult {
    success: boolean;
    responseStatus?: number;
    responseBody?: string;
    error?: string;
    durationMs: number;
    retryable: boolean;
}

/**
 * Basic URL validation before making an outbound request.
 * More comprehensive DNS/IP validation is required before production.
 */
function validateDestinationUrl(value: string): URL {
    const url = new URL(value);

    if (url.protocol !== "https:" && url.protocol !== "http:") {
        throw new Error("Webhook URL must use HTTP or HTTPS.");
    }

    if (url.username || url.password) {
        throw new Error("Webhook URLs must not contain credentials.");
    }

    const hostname = url.hostname.toLowerCase();

    if (
        hostname === "localhost" ||
        hostname.endsWith(".localhost") ||
        hostname.endsWith(".local") ||
        hostname === "metadata.google.internal" ||
        hostname === "169.254.169.254" ||
        hostname === "0.0.0.0" ||
        hostname === "::1"
    ) {
        throw new Error("Webhook URL points to a restricted destination.");
    }

    // Disallow IP literals for now. This avoids obvious private-IP targets.
    // Hostnames still require DNS resolution and IP-range validation.
    if (
        hostname.startsWith("[") ||
        /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)
    ) {
        throw new Error("Webhook URLs must use a hostname, not an IP address.");
    }

    return url;
}

/**
 * Signs the exact serialized body sent to the customer's endpoint.
 */
function createSignature(secret: string, timestamp: number, body: string) {
    const signature = createHmac("sha256", secret)
        .update(`${timestamp}.${body}`)
        .digest("hex");

    return `t=${timestamp},v1=${signature}`;
}

function getRetryDelay(attemptNumber: number): number {
    return RETRY_DELAYS_MS[
        Math.min(attemptNumber - 1, RETRY_DELAYS_MS.length - 1)
    ]!;
}

async function sendWebhook(
    url: string,
    signingSecret: string,
    eventType: string,
    deliveryId: string,
    payload: Prisma.JsonValue,
): Promise<DeliveryResult> {
    const startedAt = Date.now();

    try {
        const destination = validateDestinationUrl(url);
        const body = JSON.stringify(payload);
        const timestamp = Math.floor(Date.now() / 1000);

        const signature = createSignature(
            signingSecret,
            timestamp,
            body,
        );

        const response = await fetch(destination, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "User-Agent": "PayBridge-Webhook/1.0",
                "PayBridge-Event": eventType,
                "PayBridge-Delivery": deliveryId,
                "PayBridge-Signature": signature,
            },
            body,
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
            redirect: "manual",
        });

        const responseBody = (
            await response.text()
        ).slice(0, MAX_RESPONSE_LENGTH);

        const success = response.status >= 200 && response.status < 300;

        // Retry network/server/rate-limit/timeout failures.
        // Other 4xx responses are treated as permanent failures.
        const retryable =
            response.status === 408 ||
            response.status === 425 ||
            response.status === 429 ||
            response.status >= 500;

        return {
            success,
            responseStatus: response.status,
            responseBody,
            ...(success
                ? {}
                : { error: `Webhook endpoint returned HTTP ${response.status}` }),
            durationMs: Date.now() - startedAt,
            retryable,
        };
    } catch (error: unknown) {
        return {
            success: false,
            error: error instanceof Error ? error.message : String(error),
            durationMs: Date.now() - startedAt,
            retryable: true,
        };
    }
}

/**
 * Claims due deliveries atomically.
 *
 * SKIP LOCKED prevents multiple worker instances from claiming
 * the same delivery at the same time.
 *
 * Stale processing records are reclaimed after two minutes.
 */
async function claimPendingDeliveries(limit: number): Promise<string[]> {
    return prisma.$transaction(async (tx) => {
        const claimed = await tx.$queryRaw<ClaimedDelivery[]>`
            WITH due_deliveries AS (
                SELECT id
                FROM "WebhookDelivery"
                WHERE
                    (
                        status IN ('pending', 'retrying')
                        AND (
                            "nextAttemptAt" IS NULL
                            OR "nextAttemptAt" <= NOW()
                        )
                    )
                    OR (
                        status = 'processing'
                        AND "updatedAt" < NOW() - INTERVAL '2 minutes'
                    )
                ORDER BY "createdAt" ASC
                FOR UPDATE SKIP LOCKED
                LIMIT ${limit}
            )
            UPDATE "WebhookDelivery" AS delivery
            SET
                status = 'processing',
                "attemptCount" = delivery."attemptCount" + 1,
                "updatedAt" = NOW()
            FROM due_deliveries
            WHERE delivery.id = due_deliveries.id
            RETURNING delivery.id
        `;

        return claimed.map((delivery) => delivery.id);
    });
}

async function processDelivery(deliveryId: string): Promise<void> {
    const delivery = await prisma.webhookDelivery.findUnique({
        where: { id: deliveryId },
        include: {
            webhookEvent: true,
            webhookEndpoint: true,
        },
    });

    if (!delivery) return;

    const attemptNumber = delivery.attemptCount;

    // The endpoint may have been disabled after the delivery was created.
    if (!delivery.webhookEndpoint.isActive) {
        await prisma.webhookDelivery.update({
            where: { id: deliveryId },
            data: {
                status: "failed",
                lastError: "Webhook endpoint is inactive.",
                nextAttemptAt: null,
            },
        });

        return;
    }

    const normalizedPayload = delivery.webhookEvent.normalizedPayload;

    if (normalizedPayload === null) {
        await prisma.$transaction([
            prisma.webhookDeliveryAttempt.create({
                data: {
                    webhookDeliveryId: deliveryId,
                    attemptNumber,
                    error: "Webhook event has no normalized payload.",
                },
            }),
            prisma.webhookDelivery.update({
                where: { id: deliveryId },
                data: {
                    status: "failed",
                    lastError: "Webhook event has no normalized payload.",
                    nextAttemptAt: null,
                },
            }),
        ]);

        return;
    }

    const result = await sendWebhook(
        delivery.webhookEndpoint.url,
        delivery.webhookEndpoint.signingSecret,
        delivery.webhookEvent.eventType,
        delivery.id,
        normalizedPayload,
    );

    const shouldRetry =
        !result.success &&
        result.retryable &&
        attemptNumber < MAX_ATTEMPTS;

    const nextAttemptAt = shouldRetry
        ? new Date(Date.now() + getRetryDelay(attemptNumber))
        : null;

    const status = result.success
        ? "succeeded"
        : shouldRetry
            ? "retrying"
            : "failed";

    // Save the attempt and delivery state together.
    await prisma.$transaction([
        prisma.webhookDeliveryAttempt.create({
            data: {
                webhookDeliveryId: deliveryId,
                attemptNumber,
                responseStatus: result.responseStatus ?? null,
                responseBody: result.responseBody ?? null,
                error: result.error ?? null,
                durationMs: result.durationMs,
            },
        }),

        prisma.webhookDelivery.update({
            where: { id: deliveryId },
            data: {
                status,
                deliveredAt: result.success ? new Date() : null,
                nextAttemptAt,
                lastResponseStatus: result.responseStatus ?? null,
                lastError: result.error ?? null,
            },
        }),
    ]);
}

export const webhookDeliveryProcessor = {
    async processBatch(batchSize = 10): Promise<void> {
        const deliveryIds = await claimPendingDeliveries(batchSize);

        for (const deliveryId of deliveryIds) {
            try {
                await processDelivery(deliveryId);
            } catch (error) {
                console.error(
                    `Failed to process webhook delivery ${deliveryId}:`,
                    error,
                );

                // Do not leave a delivery permanently stuck in processing
                // when an unexpected database or processing error occurs.
                try {
                    await prisma.webhookDelivery.update({
                        where: { id: deliveryId },
                        data: {
                            status: "retrying",
                            nextAttemptAt: new Date(Date.now() + 30_000),
                            lastError:
                                error instanceof Error
                                    ? error.message
                                    : String(error),
                        },
                    });
                } catch (updateError) {
                    console.error(
                        `Failed to reschedule delivery ${deliveryId}:`,
                        updateError,
                    );
                }
            }
        }
    },
};