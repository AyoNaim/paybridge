/**
 * Frontend TypeScript types for dashboard API responses (transactions, webhooks, providers).
 */

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: PaginationMeta;
}

export interface RefundRecord {
  id: string;
  providerRefundId: string;
  amountMinor: number;
  status: string;
  reason: string | null;
  transactionId: string;
  createdAt: string;
}

export interface TransactionSummaryRecord {
  reference: string;
  provider: string;
  amountMinor: number;
  currency: string;
  status: string;
  createdAt: string;
}

export interface TransactionRecord extends TransactionSummaryRecord {
  id: string;
  providerTransactionId: string | null;
  customerEmail: string;
  customerName: string | null;
  metadata: unknown;
  paidAt: string | null;
  updatedAt: string;
  refunds?: RefundRecord[];
}

export interface WebhookAttemptRecord {
  id: string;
  webhookEventId: string;
  responseStatus: number | null;
  error: string | null;
  createdAt: string;
}

export interface WebhookEventRecord {
  id: string;
  provider: string;
  payload: unknown;
  dedupKey: string;
  status: string;
  createdAt: string;
  attempts: WebhookAttemptRecord[];
}

export interface ProviderSummary {
  provider: string;
  isActive: boolean;
}

export interface ProviderConfigRecord {
  id: string;
  provider: string;
  isActive: boolean;

  hasSecretKey: boolean;
  hasWebhookSecret: boolean;
  hasWebhookUrl: boolean;

  createdAt: string;
  updatedAt: string;
}

export interface DashboardOverview {
  summary: {
    totalTransactions: number;
    successfulTransactions: number;
    pendingTransactions: number;
    failedTransactions: number;
    successfulVolumeMinor: number;
  };
  transactionsByProvider: { provider: string; count: number }[];
  recentTransactions: TransactionSummaryRecord[];
  providers: ProviderSummary[];
  pendingWebhooks: number;
  failedWebhooks: number;
}

export interface TransactionListParams {
  page?: number;
  limit?: number;
  provider?: string;
  status?: string;
  search?: string;
}

export interface WebhookListParams {
  page?: number;
  limit?: number;
  provider?: string;
  status?: string;
}

export interface ReplayWebhookResponse {
  message: string;
  id: string;
}

export interface ProjectRecord {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectListParams {
  page?: number;
  limit?: number;
}

export interface WebhookEndpointRecord {
  id: string;
  name: string | null;
  url: string;
  events: string[];
  isActive: boolean;
  _count: {
    deliveries: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface CreateWebhookEndpointInput {
  name?: string;
  url: string;
  events?: string[];
}

export interface UpdateWebhookEndpointInput {
  name?: string | null;
  url?: string;
  events?: string[];
  isActive?: boolean;
}

export interface CreateWebhookEndpointResponse {
  message: string;
  endpoint: Omit<WebhookEndpointRecord, "_count" | "updatedAt">;
  signingSecret: string;
}

export interface WebhookEndpointListResponse {
  endpoints: WebhookEndpointRecord[];
}

export interface WebhookEndpointMutationResponse {
  message: string;
  endpoint: WebhookEndpointRecord;
}

export interface WebhookEndpointDetailsResponse {
  endpoint: WebhookEndpointRecord;
  stats: {
    pending: number;
    processing: number;
    retrying: number;
    delivered: number;
    failed: number;
  };
}

export interface WebhookDeliveryAttemptRecord {
  id: string;
  attemptNumber: number;
  responseStatus: number | null;
  responseBody: string | null;
  error: string | null;
  durationMs: number | null;
  createdAt: string;
}

export interface WebhookDeliveryRecord {
  id: string;
  webhookEventId: string;
  webhookEndpointId: string;
  status: string;
  attemptCount: number;
  nextAttemptAt: string | null;
  deliveredAt: string | null;
  lastResponseStatus: number | null;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;

  webhookEvent: {
    id: string;
    eventType: string;
    normalizedPayload: unknown;
    createdAt: string;
  };

  attempts: WebhookDeliveryAttemptRecord[];
}

export interface WebhookDeliveriesResponse {
  deliveries: WebhookDeliveryRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

export interface RotateWebhookEndpointSecretResponse {
  signingSecret: string;
}