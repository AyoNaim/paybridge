/**
 * Typed HTTP client for calling apps/api dashboard endpoints.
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

const API_BASE =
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
  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  if (!response.ok) {
    const error = (await response
      .json()
      .catch(() => ({ message: "Unknown error" }))) as { message?: string };
    throw new Error(error.message || `API error: ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export const apiClient = {
  getOverview: () => fetcher<DashboardOverview>("/dashboard/overview"),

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
