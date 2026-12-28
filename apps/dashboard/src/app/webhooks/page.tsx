"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { apiClient } from "@/lib/api-client";
import { useProject } from "@/lib/project-context";
import { formatDateTime, formatRelativeTime } from "@/lib/formatters";
import type { PaginatedResponse, WebhookEventRecord } from "@/lib/types";
import { Pagination } from "@/components/Pagination";
import { StatusBadge } from "@/components/StatusBadge";

function isAuthError(msg: string) {
  const l = msg.toLowerCase();
  return (
    l.includes("authentication") ||
    l.includes("unauthorized") ||
    l.includes("401")
  );
}

function RefreshIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M16.2 8A6.4 6.4 0 0 0 5.1 4.7L3.8 6M3.8 6V2.8M3.8 6H7M3.8 12A6.4 6.4 0 0 0 14.9 15.3l1.3-1.3m0 0v3.2m0-3.2H13"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function FilterIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className="h-4 w-4"
    >
      <path
        d="M3 5h14M5.5 10h9M8 15h4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ProviderIndicator({ provider }: { provider: string }) {
  const normalized = (provider ?? "").toLowerCase();

  return (
    <span className="inline-flex items-center gap-2 text-[13px] font-medium capitalize text-[#414a44]">
      <span
        aria-hidden="true"
        className={`h-2 w-2 rounded-full ${normalized === "paystack"
            ? "bg-[#00a878]"
            : normalized === "flutterwave"
              ? "bg-[#f5a623]"
              : "bg-[#929b94]"
          }`}
      />
      {provider ?? "unknown"}
    </span>
  );
}

function WebhooksContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { activeProjectId } = useProject();

  const [page, setPage] = useState(1);
  const [provider, setProvider] = useState(
    searchParams.get("provider") ?? ""
  );
  const [status, setStatus] = useState(searchParams.get("status") ?? "");
  const [result, setResult] =
    useState<PaginatedResponse<WebhookEventRecord> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadWebhooks = useCallback(async () => {
    if (!activeProjectId) {
      setLoading(false);
      setResult(null);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await apiClient.getWebhooks({
        page,
        limit: 20,
        projectId: activeProjectId,
        ...(provider ? { provider } : {}),
        ...(status ? { status } : {}),
      });

      setResult(response);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to load webhooks.";

      if (isAuthError(msg)) {
        return router.replace("/login");
      }

      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [page, provider, status, activeProjectId, router]);

  useEffect(() => {
    void loadWebhooks();
  }, [loadWebhooks]);

  const hasFilters = Boolean(provider || status);

  const clearFilters = () => {
    setProvider("");
    setStatus("");
    setPage(1);
  };

  const openWebhook = (id: string) => {
    router.push(`/webhooks/${encodeURIComponent(id)}?projectId=${activeProjectId}`);
  };

  const hasEvents = Boolean(result && result.data.length > 0);

  return (
    <main className="mx-auto w-full max-w-[1440px] space-y-6 pb-10">
      {/* Page heading */}
      <header className="flex flex-col justify-between gap-4 border-b border-[#e5e8e3] pb-5 sm:flex-row sm:items-end">
        <div>
          <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#89928b]">
            <span>Monitoring</span>
            <span className="text-[#c3c9c3]">/</span>
            <span className="text-[#53615a]">Webhooks</span>
          </div>

          <h1 className="text-[25px] font-semibold tracking-[-0.045em] text-[#1c2420]">
            Webhook events
          </h1>

          <p className="mt-1.5 max-w-xl text-[13px] leading-5 text-[#727d75]">
            Inspect incoming payment notifications and troubleshoot delivery
            attempts across your providers.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadWebhooks()}
          disabled={loading}
          className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-md border border-[#dce1db] bg-white px-3.5 text-[12px] font-semibold text-[#465149] shadow-[0_1px_2px_rgba(20,30,24,0.03)] transition-colors hover:border-[#bdc8bf] hover:bg-[#f8faf8] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshIcon
            className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
          />
          {loading ? "Refreshing" : "Refresh"}
        </button>
      </header>

      {/* Error state */}
      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-md border border-[#f0d5d2] bg-[#fff8f7] px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#f9e6e3] text-[12px] font-bold text-[#b64a40]">
              !
            </span>
            <div>
              <p className="text-[12px] font-semibold text-[#983e36]">
                Unable to load webhook events
              </p>
              <p className="mt-0.5 break-words text-[12px] text-[#a45e57]">
                {error}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadWebhooks()}
            className="h-8 shrink-0 self-start rounded-md border border-[#e9c7c3] bg-white px-3 text-[11px] font-semibold text-[#9d4941] transition-colors hover:bg-[#fff0ee] sm:self-center"
          >
            Try again
          </button>
        </div>
      )}

      {/* Event list */}
      <section className="overflow-hidden rounded-lg border border-[#e2e6e0] bg-white shadow-[0_1px_2px_rgba(20,30,24,0.025)]">
        {/* Section heading */}
        <div className="flex flex-col justify-between gap-3 border-b border-[#edf0ec] px-4 py-4 sm:flex-row sm:items-center sm:px-5">
          <div>
            <h2 className="text-[13px] font-semibold text-[#29322c]">
              Incoming events
            </h2>
            <p className="mt-0.5 text-[11px] text-[#89928b]">
              Webhook delivery history from connected providers.
            </p>
          </div>

          {result && (
            <span className="text-[11px] tabular-nums text-[#818b83]">
              {result.pagination.total.toLocaleString()}{" "}
              {result.pagination.total === 1 ? "event" : "events"}
            </span>
          )}
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-3 border-b border-[#edf0ec] bg-[#fbfcfa] px-4 py-3 sm:flex-row sm:items-center sm:px-5">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#929b94]">
            <FilterIcon />
            Filters
          </div>

          <div className="flex flex-1 flex-col gap-2 sm:flex-row">
            <label className="relative min-w-0 flex-1 sm:max-w-[190px]">
              <span className="sr-only">Filter by provider</span>
              <select
                value={provider}
                onChange={(e) => {
                  setProvider(e.target.value);
                  setPage(1);
                }}
                className="h-9 w-full appearance-none rounded-md border border-[#dfe4de] bg-white px-3 pr-8 text-[12px] font-medium text-[#465149] outline-none transition-colors hover:border-[#c7d0c7] focus:border-[#176b60] focus:ring-2 focus:ring-[#176b60]/10"
              >
                <option value="">All providers</option>
                <option value="paystack">Paystack</option>
                <option value="flutterwave">Flutterwave</option>
              </select>

              <svg
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#879189]"
              >
                <path
                  d="m4 6 4 4 4-4"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </label>

            <label className="relative min-w-0 flex-1 sm:max-w-[190px]">
              <span className="sr-only">Filter by status</span>
              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
                className="h-9 w-full appearance-none rounded-md border border-[#dfe4de] bg-white px-3 pr-8 text-[12px] font-medium text-[#465149] outline-none transition-colors hover:border-[#c7d0c7] focus:border-[#176b60] focus:ring-2 focus:ring-[#176b60]/10"
              >
                <option value="">All statuses</option>
                <option value="pending">Pending</option>
                <option value="processed">Processed</option>
                <option value="failed">Failed</option>
              </select>

              <svg
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#879189]"
              >
                <path
                  d="m4 6 4 4 4-4"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </label>

            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="h-9 shrink-0 self-start rounded-md px-3 text-[11px] font-semibold text-[#68746c] transition-colors hover:bg-[#eef2ee] hover:text-[#26332b]"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        {/* Table */}
        {hasEvents ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#edf0ec] bg-[#fbfcfa]">
                    <th className="px-5 py-3 text-[10px] font-semibold uppercase tracking-[0.09em] text-[#8a948c]">
                      Event ID
                    </th>
                    <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.09em] text-[#8a948c]">
                      Provider
                    </th>
                    <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.09em] text-[#8a948c]">
                      Status
                    </th>
                    <th className="px-4 py-3 text-right text-[10px] font-semibold uppercase tracking-[0.09em] text-[#8a948c]">
                      Attempts
                    </th>
                    <th className="px-5 py-3 text-right text-[10px] font-semibold uppercase tracking-[0.09em] text-[#8a948c]">
                      Received
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#f0f2ef]">
                  {result!.data.map((event) => (
                    <tr
                      key={event.id}
                      tabIndex={0}
                      role="link"
                      aria-label={`View webhook event ${event.id}`}
                      onClick={() => openWebhook(event.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          openWebhook(event.id);
                        }
                      }}
                      className="group cursor-pointer outline-none transition-colors hover:bg-[#f8faf8] focus-visible:bg-[#f2f7f4] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#176b60]"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="max-w-[260px] truncate font-mono text-[11px] font-medium text-[#3d4941]">
                            {event.id}
                          </span>
                          <svg
                            viewBox="0 0 16 16"
                            fill="none"
                            aria-hidden="true"
                            className="h-3.5 w-3.5 shrink-0 text-[#b5bdb6] opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                          >
                            <path
                              d="M4.5 11.5 11 5m0 0H5.5M11 5v5.5"
                              stroke="currentColor"
                              strokeWidth="1.3"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <ProviderIndicator provider={event.provider} />
                      </td>

                      <td className="px-4 py-3.5">
                        <StatusBadge status={event.status} />
                      </td>

                      <td className="px-4 py-3.5 text-right font-mono text-[12px] tabular-nums text-[#59645c]">
                        {event.attempts?.length ?? 0}
                      </td>

                      <td
                        className="px-5 py-3.5 text-right"
                        title={formatDateTime(event.createdAt)}
                      >
                        <span className="text-[12px] tabular-nums text-[#69756d]">
                          {formatRelativeTime(event.createdAt)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {result && (
              <div className="border-t border-[#edf0ec] px-4 py-3 sm:px-5">
                <Pagination
                  pagination={result.pagination}
                  disabled={loading}
                  onPageChange={setPage}
                />
              </div>
            )}
          </>
        ) : (
          <div className="flex min-h-[260px] flex-col items-center justify-center px-5 py-12 text-center">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg border border-[#e5eae4] bg-[#f7f9f6] text-[#758279]">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="h-5 w-5"
              >
                <path
                  d="M4 7.5h16M6.5 7.5v11h11v-11M9 7.5V5h6v2.5M9.5 11.5h5M9.5 14.5h5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <p className="text-[13px] font-semibold text-[#354139]">
              {loading
                ? "Loading webhook events"
                : "No matching webhook events"}
            </p>

            <p className="mt-1.5 max-w-sm text-[12px] leading-5 text-[#879189]">
              {loading
                ? "Retrieving your latest incoming events."
                : hasFilters
                  ? "There are no events matching these filters. Try changing or clearing your filters."
                  : "Incoming webhook notifications will appear here when your providers send them."}
            </p>

            {!loading && hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 text-[12px] font-semibold text-[#176b60] transition-colors hover:text-[#11584f]"
              >
                Clear filters
              </button>
            )}
          </div>
        )}
      </section>
    </main>
  );
}

export default function WebhooksPage() {
  const { activeProjectId } = useProject();

  if (!activeProjectId) {
    return (
      <main className="mx-auto w-full max-w-[1440px] space-y-6 pb-10">
        <header className="flex flex-col justify-between gap-4 border-b border-[#e5e8e3] pb-5 sm:flex-row sm:items-end">
          <div>
            <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#89928b]">
              <span>Monitoring</span>
              <span className="text-[#c3c9c3]">/</span>
              <span className="text-[#53615a]">Webhooks</span>
            </div>

            <h1 className="text-[25px] font-semibold tracking-[-0.045em] text-[#1c2420]">
              Webhook events
            </h1>

            <p className="mt-1.5 max-w-xl text-[13px] leading-5 text-[#727d75]">
              Select a project to view your webhook events.
            </p>
          </div>
        </header>

        <div className="flex min-h-[260px] flex-col items-center justify-center px-5 py-12 text-center">
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg border border-[#e5eae4] bg-[#f7f9f6] text-[#758279]">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="h-5 w-5"
            >
              <path
                d="M4 7.5h16M6.5 7.5v11h11v-11M9 7.5V5h6v2.5M9.5 11.5h5M9.5 14.5h5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <p className="text-[13px] font-semibold text-[#354139]">
            No project selected
          </p>

          <p className="mt-1.5 max-w-sm text-[12px] leading-5 text-[#879189]">
            Create or select a project from the sidebar to view webhook events.
          </p>
        </div>
      </main>
    );
  }

  return (
    <Suspense
      fallback={
        <div className="flex min-h-[240px] items-center justify-center text-[12px] text-[#89928b]">
          Loading webhook events…
        </div>
      }
    >
      <WebhooksContent />
    </Suspense>
  );
}