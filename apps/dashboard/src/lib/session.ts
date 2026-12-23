import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE_NAME = "paybridge_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24; // 24 hours

export function getDashboardAuthSecret(): string {
  const secret = process.env.DASHBOARD_AUTH_SECRET || "whatthehellishappening";
  if (!secret || secret.length < 8) {
    throw new Error(
      "DASHBOARD_AUTH_SECRET must be set on the dashboard server (minimum 8 characters).",
    );
  }
  return secret;
}

export function getServerApiBaseUrl(): string {
  return (
    process.env.API_BASE_URL ||
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://localhost:4000"
  );
}

function constantTimeEquals(a: string, b: string): boolean {
  const aHash = createHash("sha256").update(a).digest();
  const bHash = createHash("sha256").update(b).digest();
  return timingSafeEqual(aHash, bHash);
}

export function verifySubmittedSecret(submitted: string): boolean {
  return constantTimeEquals(submitted, getDashboardAuthSecret());
}

export function createSessionToken(): string {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS;
  const payload = String(expiresAt);
  const signature = createHmac("sha256", getDashboardAuthSecret())
    .update(payload)
    .digest("hex");
  return `${payload}.${signature}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token) {
    return false;
  }

  const [expiresRaw, providedSignature] = token.split(".");
  if (!expiresRaw || !providedSignature) {
    return false;
  }

  const expiresAt = Number(expiresRaw);
  if (!Number.isFinite(expiresAt) || expiresAt < Math.floor(Date.now() / 1000)) {
    return false;
  }

  const expectedSignature = createHmac("sha256", getDashboardAuthSecret())
    .update(expiresRaw)
    .digest("hex");

  return constantTimeEquals(providedSignature, expectedSignature);
}
