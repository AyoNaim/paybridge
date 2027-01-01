/**
 * Typed HTTP client for calling PayBridge dashboard endpoints.
 *
 * Browser calls go through the Next.js same-origin proxy (/api/proxy)
 * using HTTP-only cookies. DASHBOARD_AUTH_SECRET never reaches the browser.
 *
 * Server Component calls go directly to apps/api using the server-side
 * Bearer secret.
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
  ProjectRecord,
  ProjectListParams,
  WebhookEndpointRecord,
  CreateWebhookEndpointInput,
  CreateWebhookEndpointResponse,
  UpdateWebhookEndpointInput,
  WebhookEndpointListResponse,
  WebhookEndpointMutationResponse,
  WebhookEndpointDetailsResponse,
  WebhookDeliveriesResponse,
  RotateWebhookEndpointSecretResponse
} from "./types";

const SERVER_API_BASE =
  process.env.API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:4000";

type PaymentProvider = "paystack" | "flutterwave";

export interface GenerateWebhookUrlResponse {
  provider: PaymentProvider;
  projectId: string;
  webhookUrl: string;
  generated: boolean;
}

interface ApiErrorResponse {
  message?: string;
  error?: string;
}

function buildQuery(
  params: Record<string, string | number | undefined>,
): string {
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

  if (!headers.has("Content-Type") && options.body !== undefined) {
    headers.set("Content-Type", "application/json");
  }

  if (!isBrowser && process.env.DASHBOARD_AUTH_SECRET) {
    headers.set(
      "Authorization",
      `Bearer ${process.env.DASHBOARD_AUTH_SECRET}`,
    );
  }

  const response = await fetch(url, {
    ...options,
    headers,
    ...(isBrowser ? { credentials: "include" as const } : {}),
  });

  if (!response.ok) {
    const error = (await response
      .json()
      .catch(() => ({ message: "Unknown error" }))) as ApiErrorResponse;

    throw new Error(
      error.message ||
      error.error ||
      `API request failed with status ${response.status}`,
    );
  }

  return response.json() as Promise<T>;
}

async function authRequest(
  path: string,
  body?: unknown,
): Promise<{ message: string }> {
  const response = await fetch(path, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  if (!response.ok) {
    const error = (await response
      .json()
      .catch(() => ({ message: "Authentication failed" }))) as ApiErrorResponse;

    throw new Error(
      error.message || error.error || `Auth error: ${response.status}`,
    );
  }

  return response.json() as Promise<{ message: string }>;
}

export const apiClient = {
  login: (secret: string) =>
    authRequest("/api/auth/login", { secret }),

  logout: () =>
    authRequest("/api/auth/logout"),

  getOverview: (projectId?: string) =>
    fetcher<DashboardOverview>(
      `/proxy/dashboard/overview${buildQuery({ projectId })}`,
    ),

  getTransactions: (
    params: TransactionListParams & { projectId?: string } = {},
  ) =>
    fetcher<PaginatedResponse<TransactionRecord>>(
      `/proxy/dashboard/transactions${buildQuery({ ...params })}`,
    ),

  getTransactionByReference: (
    reference: string,
    projectId?: string,
  ) =>
    fetcher<TransactionRecord>(
      `/proxy/dashboard/transactions/${encodeURIComponent(reference)}${buildQuery({ projectId })}`,
    ),

  getWebhooks: (
    params: WebhookListParams & { projectId?: string } = {},
  ) =>
    fetcher<PaginatedResponse<WebhookEventRecord>>(
      `/proxy/dashboard/webhooks${buildQuery({ ...params })}`,
    ),

  getWebhookById: (
    id: string,
    projectId?: string,
  ) =>
    fetcher<WebhookEventRecord>(
      `/proxy/dashboard/webhooks/${encodeURIComponent(id)}${buildQuery({ projectId })}`,
    ),

  replayWebhook: (
    id: string,
    projectId?: string,
  ) =>
    fetcher<ReplayWebhookResponse>(
      `/proxy/dashboard/webhooks/${encodeURIComponent(id)}/replay${buildQuery({ projectId })}`,
      { method: "POST" },
    ),

  getProviders: (projectId?: string) =>
    fetcher<ProviderConfigRecord[]>(
      `/proxy/dashboard/providers${buildQuery({ projectId })}`,
    ),

  updateProviderStatus: (
    provider: string,
    isActive: boolean,
    projectId?: string,
  ) =>
    fetcher<ProviderConfigRecord>(
      `/proxy/dashboard/providers/${encodeURIComponent(provider)}${buildQuery({ projectId })}`,
      {
        method: "PATCH",
        body: JSON.stringify({ isActive }),
      },
    ),

  /**
   * Generate or retrieve the incoming provider webhook URL.
   *
   * The backend preserves an existing token, so calling this method
   * repeatedly will not rotate or invalidate an existing webhook URL.
   */
  generateProviderWebhookUrl: (
    projectId: string,
    provider: PaymentProvider,
  ) =>
    fetcher<GenerateWebhookUrlResponse>(
      `/proxy/dashboard/projects/${encodeURIComponent(projectId)}/providers/${provider}/webhook-url`,
      {
        method: "POST",
      },
    ),

  updateProviderCredentials: (
    provider: "paystack" | "flutterwave",
    projectId: string,
    credentials: {
      secretKey?: string;
      webhookSecretHash?: string;
    },
  ) =>
    fetcher<ProviderConfigRecord>(
      `/proxy/dashboard/providers/${encodeURIComponent(provider)}/credentials${buildQuery({ projectId })}`,
      {
        method: "PATCH",
        body: JSON.stringify(credentials),
      },
    ),

  createProviderCredentials: (
    provider: "paystack" | "flutterwave",
    projectId: string,
    credentials: {
      secretKey?: string;
      webhookSecretHash?: string;
    },
  ) =>
    fetcher<ProviderConfigRecord>(
      `/proxy/dashboard/providers/${encodeURIComponent(provider)}/credentials${buildQuery({ projectId })}`,
      {
        method: "POST",
        body: JSON.stringify(credentials),
      },
    ),

  getProjects: (params: ProjectListParams = {}) =>
    fetcher<{
      data: ProjectRecord[];
      defaultProject: ProjectRecord | null;
    }>(
      `/proxy/dashboard/projects${buildQuery({ ...params })}`,
    ),

  createProject: (body: {
    name: string;
    description?: string;
  }) =>
    fetcher<{ data: ProjectRecord }>("/proxy/dashboard/projects/", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  getWebhookEndpoints: (projectId: string) =>
    fetcher<WebhookEndpointListResponse>(
      `/proxy/dashboard/webhook-endpoints/${encodeURIComponent(projectId)}/webhook-endpoints`,
    ),

  createWebhookEndpoint: (
    projectId: string,
    body: CreateWebhookEndpointInput,
  ) =>
    fetcher<CreateWebhookEndpointResponse>(
      `/proxy/dashboard/webhook-endpoints/${encodeURIComponent(projectId)}/webhook-endpoints`,
      {
        method: "POST",
        body: JSON.stringify(body),
      },
    ),

  updateWebhookEndpoint: (
    projectId: string,
    endpointId: string,
    body: UpdateWebhookEndpointInput,
  ) =>
    fetcher<WebhookEndpointMutationResponse>(
      `/proxy/dashboard/webhook-endpoints/${encodeURIComponent(projectId)}/webhook-endpoints/${encodeURIComponent(endpointId)}`,
      {
        method: "PATCH",
        body: JSON.stringify(body),
      },
    ),

  deleteWebhookEndpoint: (
    projectId: string,
    endpointId: string,
  ) =>
    fetcher<{ message: string }>(
      `/proxy/dashboard/webhook-endpoints/${encodeURIComponent(projectId)}/webhook-endpoints/${encodeURIComponent(endpointId)}`,
      {
        method: "DELETE",
      },
    ),

  getWebhookEndpoint: (projectId: string, endpointId: string) =>
    fetcher<WebhookEndpointDetailsResponse>(
      `/proxy/dashboard/webhook-endpoints/${encodeURIComponent(projectId)}/webhook-endpoints/${encodeURIComponent(endpointId)}`
    ),

  getWebhookDeliveries: (
    projectId: string,
    endpointId: string,
    page = 1,
    limit = 20
  ) =>
    fetcher<WebhookDeliveriesResponse>(
      `/proxy/dashboard/webhook-endpoints/${encodeURIComponent(projectId)}/webhook-endpoints/${encodeURIComponent(endpointId)}/deliveries?page=${page}&limit=${limit}`
    ),

  rotateWebhookEndpointSecret: (
    projectId: string,
    endpointId: string,
  ) =>
    fetcher<RotateWebhookEndpointSecretResponse>(
      `/proxy/dashboard/webhook-endpoints/${encodeURIComponent(projectId)}/webhook-endpoints/${encodeURIComponent(endpointId)}/rotate-secret`,
      {
        method: "POST",
      },
    ),
};
