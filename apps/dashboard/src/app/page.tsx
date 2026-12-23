"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { apiClient } from "@/lib/api-client";
import { formatMoney, formatRelativeTime } from "@/lib/formatters";
import type { DashboardOverview } from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";

function isAuthError(message: string): boolean {
  const lower = message.toLowerCase();
  return lower.includes("authentication") || lower.includes("unauthorized") || lower.includes("401");
}

export default function OverviewPage() {
  const router = useRouter();
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const overview = await apiClient.getOverview();
      setData(overview);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to load overview.";
      if (isAuthError(message)) {
        router.replace("/login");
        return;
      }
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const activeProvidersCount =
    data?.providers.filter((provider) => provider.isActive).length ?? 0;

  const uniqueRecentCurrencies = Array.from(
    new Set(data?.recentTransactions.map((tx) => tx.currency.toUpperCase()) ?? []),
  );
  const volumeDisplay =
    data === null
      ? "—"
      : uniqueRecentCurrencies.length === 1 && uniqueRecentCurrencies[0]
        ? formatMoney(data.summary.successfulVolumeMinor, uniqueRecentCurrencies[0])
        : `${data.summary.successfulVolumeMinor.toLocaleString()} minor`;

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Overview</h1>
          <p className="page-subtitle">
            Transaction status, webhook queue health, and configured providers.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={loading}
            onClick={() => void loadOverview()}
          >
            {loading ? "Refreshing…" : "Refresh"}
          </button>
          <Link href="/transactions" className="btn btn-primary">
            View transactions
          </Link>
        </div>
      </div>

      {error ? (
        <div className="alert alert-danger" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => void loadOverview()}
          >
            Retry
          </button>
        </div>
      ) : null}

      {data && data.failedWebhooks > 0 ? (
        <div className="alert alert-warning" role="status">
          <span>
            <strong className="mono">{data.failedWebhooks}</strong> webhook{" "}
            {data.failedWebhooks === 1 ? "event requires" : "events require"} inspection
            or replay.
          </span>
          <Link href="/webhooks?status=failed" className="btn btn-secondary btn-sm">
            Inspect failed webhooks
          </Link>
        </div>
      ) : null}

      <section className="stats-grid" aria-label="Summary metrics">
        <div className="stat-card">
          <div className="stat-label">Total transactions</div>
          <div className="stat-value">
            {data ? data.summary.totalTransactions.toLocaleString() : "—"}
          </div>
          <div className="stat-meta">
            {data
              ? `${data.summary.succeeded ?? data.summary.successfulTransactions} succeeded`
              : "Loading summary"}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Successful volume</div>
          <div className="stat-value">{volumeDisplay}</div>
          <div className="stat-meta">
            {data && uniqueRecentCurrencies.length > 1
              ? "Aggregated minor units (mixed currencies)"
              : "Sum of succeeded transactions"}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Webhook queue</div>
          <div className="stat-value">
            {data ? data.pendingWebhooks.toLocaleString() : "—"}
          </div>
          <div className="stat-meta">
            {data
              ? `${data.failedWebhooks} failed · ${data.pendingWebhooks} pending`
              : "Loading queue"}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Active providers</div>
          <div className="stat-value">
            {data ? `${activeProvidersCount} / ${data.providers.length}` : "—"}
          </div>
          <div className="stat-meta">
            {data
              ? `${data.summary.pendingTransactions} pending · ${data.summary.failedTransactions} failed tx`
              : "Checking configs"}
          </div>
        </div>
      </section>

      <div className="detail-grid">
        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Transactions by provider</h2>
          </div>
          {!data || data.transactionsByProvider.length === 0 ? (
            <div className="empty-state">
              {loading ? "Loading provider totals…" : "No transactions recorded yet."}
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Provider</th>
                    <th className="text-right">Transactions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.transactionsByProvider.map((entry) => (
                    <tr
                      key={entry.provider}
                      className="clickable"
                      onClick={() =>
                        router.push(
                          `/transactions?provider=${encodeURIComponent(entry.provider)}`,
                        )
                      }
                    >
                      <td>
                        <span className="provider-tag">
                          <span
                            className={`provider-dot provider-dot-${entry.provider.toLowerCase()}`}
                            aria-hidden="true"
                          />
                          {entry.provider}
                        </span>
                      </td>
                      <td className="text-right mono">
                        {entry.count.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Provider status</h2>
            <Link href="/providers" className="btn btn-ghost btn-sm">
              Manage
            </Link>
          </div>
          {!data || data.providers.length === 0 ? (
            <div className="empty-state">
              {loading
                ? "Loading provider configs…"
                : "No provider configs found in database."}
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Provider</th>
                    <th className="text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.providers.map((provider) => (
                    <tr key={provider.provider}>
                      <td>
                        <span className="provider-tag">
                          <span
                            className={`provider-dot provider-dot-${provider.provider.toLowerCase()}`}
                            aria-hidden="true"
                          />
                          {provider.provider}
                        </span>
                      </td>
                      <td className="text-right">
                        <StatusBadge
                          status={provider.isActive ? "active" : "inactive"}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <section className="panel">
        <div className="panel-header">
          <h2 className="panel-title">Recent transactions</h2>
          <Link href="/transactions" className="btn btn-ghost btn-sm">
            View all
          </Link>
        </div>
        {!data || data.recentTransactions.length === 0 ? (
          <div className="empty-state">
            <p className="empty-state-title">
              {loading ? "Loading recent transactions…" : "No transactions yet"}
            </p>
            {loading
              ? null
              : "Transactions initialised via PayBridge will appear here."}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Provider</th>
                  <th className="text-right">Amount</th>
                  <th>Status</th>
                  <th className="text-right">Created</th>
                </tr>
              </thead>
              <tbody>
                {data.recentTransactions.map((tx) => (
                  <tr
                    key={tx.reference}
                    className="clickable"
                    onClick={() =>
                      router.push(
                        `/transactions/${encodeURIComponent(tx.reference)}`,
                      )
                    }
                  >
                    <td className="mono">{tx.reference}</td>
                    <td>
                      <span className="provider-tag">
                        <span
                          className={`provider-dot provider-dot-${tx.provider.toLowerCase()}`}
                          aria-hidden="true"
                        />
                        {tx.provider}
                      </span>
                    </td>
                    <td className="text-right mono">
                      {formatMoney(tx.amountMinor, tx.currency)}
                    </td>
                    <td>
                      <StatusBadge status={tx.status} />
                    </td>
                    <td className="text-right muted tabular">
                      {formatRelativeTime(tx.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
