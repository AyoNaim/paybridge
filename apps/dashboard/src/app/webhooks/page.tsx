"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { apiClient } from "@/lib/api-client";
import { formatDateTime, formatRelativeTime } from "@/lib/formatters";
import type { PaginatedResponse, WebhookEventRecord } from "@/lib/types";
import { Pagination } from "@/components/Pagination";
import { StatusBadge } from "@/components/StatusBadge";

function isAuthError(msg: string) {
  const l = msg.toLowerCase();
  return l.includes("authentication") || l.includes("unauthorized") || l.includes("401");
}

function WebhooksContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [page, setPage] = useState(1);
  const [provider, setProvider] = useState(searchParams.get("provider") ?? "");
  const [status, setStatus] = useState(searchParams.get("status") ?? "");
  const [result, setResult] = useState<PaginatedResponse<WebhookEventRecord> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadWebhooks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiClient.getWebhooks({
        page,
        limit: 20,
        ...(provider ? { provider } : {}),
        ...(status ? { status } : {}),
      });
      setResult(response);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load webhooks.";
      if (isAuthError(msg)) return router.replace("/login");
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [page, provider, status, router]);

  useEffect(() => { void loadWebhooks(); }, [loadWebhooks]);

  const hasFilters = Boolean(provider || status);

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Webhook Events</h1>
          <p className="page-subtitle">Monitor and debug incoming webhook notifications.</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-secondary" disabled={loading} onClick={() => void loadWebhooks()}>
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger" role="alert">
          <span>{error}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void loadWebhooks()}>Retry</button>
        </div>
      )}

      <section className="panel">
        <div className="filter-bar">
          <select className="select" value={provider} onChange={(e) => { setProvider(e.target.value); setPage(1); }}>
            <option value="">All providers</option>
            <option value="paystack">paystack</option>
            <option value="flutterwave">flutterwave</option>
          </select>
          <select className="select" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            <option value="pending">pending</option>
            <option value="processed">processed</option>
            <option value="failed">failed</option>
          </select>
          {hasFilters && (
            <button type="button" className="btn btn-ghost" onClick={() => { setProvider(""); setStatus(""); setPage(1); }}>Clear</button>
          )}
        </div>

        {!result || result.data.length === 0 ? (
          <div className="empty-state">
            <p className="empty-state-title">{loading ? "Loading webhooks…" : "No matching webhooks"}</p>
            {!loading && (hasFilters ? "Try adjusting or clearing your active filters." : "Incoming webhooks will appear here.")}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Event ID</th>
                  <th>Provider</th>
                  <th>Status</th>
                  <th className="text-right">Attempts</th>
                  <th className="text-right">Received</th>
                </tr>
              </thead>
              <tbody>
                {result.data.map((event) => (
                  <tr key={event.id} className="clickable" onClick={() => router.push(`/webhooks/${encodeURIComponent(event.id)}`)}>
                    <td className="mono truncate max-w-[200px]">{event.id}</td>
                    <td>
                      <span className="provider-tag">
                        <span className={`provider-dot provider-dot-${event.provider.toLowerCase()}`} />
                        {event.provider}
                      </span>
                    </td>
                    <td><StatusBadge status={event.status} /></td>
                    <td className="text-right secondary">{event.attempts?.length ?? 0}</td>
                    <td className="text-right muted tabular" title={formatDateTime(event.createdAt)}>{formatRelativeTime(event.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {result && <Pagination pagination={result.pagination} disabled={loading} onPageChange={setPage} />}
      </section>
    </>
  );
}

export default function WebhooksPage() {
  return (
    <Suspense fallback={<div className="empty-state">Loading webhooks…</div>}>
      <WebhooksContent />
    </Suspense>
  );
}

