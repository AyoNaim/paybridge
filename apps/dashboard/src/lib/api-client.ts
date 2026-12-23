/**
 * Typed HTTP client for calling PayBridge dashboard endpoints.
 * - Browser calls go through Next.js's same-origin proxy (/api/proxy) with HTTP-only cookies
 *   so DASHBOARD_AUTH_SECRET never reaches the browser or localStorage.
 * - Server Component calls go directly to apps/api with the server-side Bearer secret.
 */

import type {
  DashboardOverview,
  PaginatedResponse,
  ProviderConfigRecord,
  ReplayWebhookResponse,
  TransactionListParams,
  TransactionRecord,
  WebhookEventRecord,
  WebhookListParams,
} from "./types";

const SERVER_API_BASE =
  process.env.API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:4000";

function buildQuery(params: Record<string, string | number | undefined>): string {
  const searchParams = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") {
      searchParams.set(key, String(value));
    }
  }

  const query = searchParams.toString();
  return query ? `?${query}` : "";
}

async function fetcher<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const isBrowser = typeof window !== "undefined";
  const url = isBrowser
    ? `/api/${endpoint}`
    : `${SERVER_API_BASE}${endpoint}`;

  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (!isBrowser && process.env.DASHBOARD_AUTH_SECRET) {
    headers.set("Authorization", `Bearer ${process.env.DASHBOARD_AUTH_SECRET}`);
  }

  const response = await fetch(url, {
    ...options,
    headers,
    ...(isBrowser ? { credentials: "include" as const } : {}),
  });

  if (!response.ok) {
    const error = (await response
      .json()
      .catch(() => ({ message: "Unknown error" }))) as { message?: string };
    throw new Error(error.message || `API error: ${response.status}`);
  }

  return response.json() as Promise<T>;
}

async function authRequest(path: string, body?: unknown): Promise<{ message: string }> {
  const response = await fetch(path, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  if (!response.ok) {
    const error = (await response
      .json()
      .catch(() => ({ message: "Authentication failed" }))) as { message?: string };
    throw new Error(error.message || `Auth error: ${response.status}`);
  }

  return response.json() as Promise<{ message: string }>;
}

export const apiClient = {
  login: (secret: string) => authRequest("/api/auth/login", { secret }),

  logout: () => authRequest("/api/auth/logout"),

  getOverview: () => fetcher<DashboardOverview>("/api/proxy/dashboard/overview"),

  getTransactions: (params: TransactionListParams = {}) =>
    fetcher<PaginatedResponse<TransactionRecord>>(
      `/dashboard/transactions${buildQuery({ ...params })}`,
    ),

  getTransactionByReference: (reference: string) =>
    fetcher<TransactionRecord>(
      `/dashboard/transactions/${encodeURIComponent(reference)}`,
    ),

  getWebhooks: (params: WebhookListParams = {}) =>
    fetcher<PaginatedResponse<WebhookEventRecord>>(
      `/dashboard/webhooks${buildQuery({ ...params })}`,
    ),

  getWebhookById: (id: string) =>
    fetcher<WebhookEventRecord>(
      `/dashboard/webhooks/${encodeURIComponent(id)}`,
    ),

  replayWebhook: (id: string) =>
    fetcher<ReplayWebhookResponse>(
      `/dashboard/webhooks/${encodeURIComponent(id)}/replay`,
      { method: "POST" },
    ),

  getProviders: () => fetcher<ProviderConfigRecord[]>("/dashboard/providers"),

  updateProviderStatus: (provider: string, isActive: boolean) =>
    fetcher<ProviderConfigRecord>(
      `/dashboard/providers/${encodeURIComponent(provider)}`,
      {
        method: "PATCH",
        body: JSON.stringify({ isActive }),
      },
    ),
};
