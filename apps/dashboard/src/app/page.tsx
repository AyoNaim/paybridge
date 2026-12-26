
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { apiClient } from "@/lib/api-client";
import { useProject } from "@/lib/project-context";
import { formatMoney, formatRelativeTime } from "@/lib/formatters";
import type { DashboardOverview } from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";

function isAuthError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("authentication") ||
    lower.includes("unauthorized") ||
    lower.includes("401")
  );
}

function ProviderIndicator({ provider }: { provider: string }) {
  const name = provider.toLowerCase();

  const indicatorColor =
    name === "paystack"
      ? "bg-[#16a58a]"
      : name === "flutterwave"
        ? "bg-[#f5a623]"
        : "bg-slate-400";

  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        className={`h-2 w-2 shrink-0 rounded-full ${indicatorColor}`}
        aria-hidden="true"
      />
      <span className="font-medium capitalize text-[#252b28]">
        {provider}
      </span>
    </span>
  );
}

function MetricCard({
  label,
  value,
  detail,
  index,
}: {
  label: string;
  value: string;
  detail: string;
  index: string;
}) {
  return (
    <div className="group relative min-w-0 border border-[#e6e9e5] bg-white p-5 transition-colors duration-200 hover:border-[#cbd5cf] sm:p-6">
      <div className="mb-7 flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7b847e]">
          {label}
        </span>
        <span className="font-mono text-[10px] text-[#a3aaa5]">
          {index}
        </span>
      </div>

      <div className="min-w-0 truncate text-[clamp(1.65rem,3vw,2.2rem)] font-semibold tracking-[-0.055em] text-[#202723]">
        {value}
      </div>

      <div className="mt-2 text-xs text-[#858e88]">{detail}</div>

      <div className="absolute bottom-0 left-0 h-[2px] w-0 bg-[#176b60] transition-all duration-300 group-hover:w-full" />
    </div>
  );
}

export default function OverviewPage() {
  const router = useRouter();
  const { activeProjectId, loading: projectsLoading } = useProject();

  const [data, setData] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    if (!activeProjectId) {
      setLoading(false);
      setData(null);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const overview = await apiClient.getOverview(activeProjectId);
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
  }, [activeProjectId, router]);

  useEffect(() => {
    if (projectsLoading || !activeProjectId) return;
    void loadOverview();
  }, [loadOverview, activeProjectId, projectsLoading]);

  const activeProvidersCount =
    data?.providers.filter((provider) => provider.isActive).length ?? 0;

  const uniqueRecentCurrencies = Array.from(
    new Set(
      data?.recentTransactions.map((tx) => tx.currency.toUpperCase()) ?? [],
    ),
  );

  const volumeDisplay =
    data === null
      ? "—"
      : uniqueRecentCurrencies.length === 1 && uniqueRecentCurrencies[0]
        ? formatMoney(
          data.summary.successfulVolumeMinor,
          uniqueRecentCurrencies[0],
        )
        : `${data.summary.successfulVolumeMinor.toLocaleString()} minor`;

  if (!activeProjectId) {
    return (
      <div className="mx-auto w-full max-w-[1440px] space-y-8 pb-10">
        <header className="flex flex-col justify-between gap-5 border-b border-[#e6e9e5] pb-6 sm:flex-row sm:items-end">
          <div>
            <div className="mb-3 flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#176b60]" />
              <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#7b847e]">
                PayBridge / Dashboard
              </span>
            </div>

            <h1 className="text-3xl font-semibold tracking-[-0.055em] text-[#202723] sm:text-[2.35rem]">
              Overview
            </h1>

            <p className="mt-2 max-w-xl text-sm leading-6 text-[#747e77]">
              Select a project to view your payment infrastructure data.
            </p>
          </div>
        </header>

        <div className="flex min-h-64 items-center justify-center px-5 text-center">
          <div className="flex flex-col items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-[#e5eae4] bg-[#f7f9f6] text-[#758279]">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="h-6 w-6"
              >
                <path
                  d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <p className="text-sm font-semibold text-[#465149]">
              No project selected
            </p>

            <p className="mt-1 max-w-sm text-xs leading-5 text-[#929b94]">
              Create or select a project from the sidebar to view transactions,
              webhooks, and provider configurations.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-8 pb-10">
      {/* Page heading */}
      <header className="flex flex-col justify-between gap-5 border-b border-[#e6e9e5] pb-6 sm:flex-row sm:items-end">
        <div>
          <div className="mb-3 flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[#176b60]" />
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#7b847e]">
              PayBridge / Dashboard
            </span>
          </div>

          <h1 className="text-3xl font-semibold tracking-[-0.055em] text-[#202723] sm:text-[2.35rem]">
            Overview
          </h1>

          <p className="mt-2 max-w-xl text-sm leading-6 text-[#747e77]">
            A live view of your payment infrastructure, transaction activity
            and webhook health.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadOverview()}
            className="inline-flex h-10 items-center justify-center gap-2 border border-[#dfe4df] bg-white px-4 text-xs font-semibold text-[#414b45] transition-colors hover:border-[#aebbb2] hover:bg-[#f8faf8] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <svg
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              aria-hidden="true"
            >
              <path
                d="M20 11a8.1 8.1 0 0 0-14.9-4L3 10m0-7v7h7M4 13a8.1 8.1 0 0 0 14.9 4L21 14m0 7v-7h-7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            {loading ? "Refreshing" : "Refresh data"}
          </button>

          <Link
            href="/transactions"
            className="inline-flex h-10 items-center justify-center gap-2 bg-[#176b60] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#11584f]"
          >
            Transactions
            <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </header>

      {/* Error notice */}
      {error && (
        <div
          role="alert"
          className="flex flex-col justify-between gap-3 border border-[#f0d5d1] bg-[#fff8f7] px-4 py-3 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center bg-[#fbe9e6] text-xs font-bold text-[#b94b3e]">
              !
            </span>
            <div>
              <p className="text-xs font-semibold text-[#9d4035]">
                Unable to load dashboard data
              </p>
              <p className="mt-1 break-words text-xs text-[#a35c53]">
                {error}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadOverview()}
            className="shrink-0 self-start text-xs font-semibold text-[#a04439] underline decoration-[#d9a49e] underline-offset-4 hover:text-[#793027] sm:self-center"
          >
            Try again
          </button>
        </div>
      )}

      {/* Failed webhook notice */}
      {data && data.failedWebhooks > 0 && (
        <div
          role="status"
          className="flex flex-col justify-between gap-3 border border-[#eadfc8] bg-[#fffcf5] px-4 py-3 sm:flex-row sm:items-center"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center border border-[#eadfc8] bg-white text-[#a47b31]">
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                aria-hidden="true"
              >
                <path
                  d="M12 9v4m0 4h.01M10.3 3.9 2.8 17a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3l-7.5-13.1a2 2 0 0 0-3.4 0Z"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>

            <div>
              <p className="text-xs font-semibold text-[#755a29]">
                Webhook attention required
              </p>
              <p className="mt-0.5 text-xs text-[#8d774e]">
                <span className="font-mono font-semibold">
                  {data.failedWebhooks}
                </span>{" "}
                webhook {data.failedWebhooks === 1 ? "event requires" : "events require"}{" "}
                inspection or replay.
              </p>
            </div>
          </div>

          <Link
            href="/webhooks?status=failed"
            className="shrink-0 self-start text-xs font-semibold text-[#80632d] underline decoration-[#cdbb95] underline-offset-4 hover:text-[#59441f] sm:self-center"
          >
            Inspect failed events →
          </Link>
        </div>
      )}

      {/* Summary metrics */}
      <section aria-label="Summary metrics">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.13em] text-[#626d65]">
            System summary
          </h2>
          <span className="font-mono text-[10px] text-[#a0a9a2]">
            01 — 04
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            index="01"
            label="Total transactions"
            value={
              data
                ? data.summary.totalTransactions.toLocaleString()
                : "—"
            }
            detail={
              data
                ? `${data.summary.successfulTransactions.toLocaleString()} succeeded`
                : "Loading summary"
            }
          />

          <MetricCard
            index="02"
            label="Successful volume"
            value={volumeDisplay}
            detail={
              data && uniqueRecentCurrencies.length > 1
                ? "Aggregated minor units · mixed currencies"
                : "Sum of succeeded transactions"
            }
          />

          <MetricCard
            index="03"
            label="Pending webhooks"
            value={
              data ? data.pendingWebhooks.toLocaleString() : "—"
            }
            detail={
              data
                ? `${data.failedWebhooks} failed · ${data.pendingWebhooks} pending`
                : "Loading queue"
            }
          />

          <MetricCard
            index="04"
            label="Active providers"
            value={
              data ? `${activeProvidersCount} / ${data.providers.length}` : "—"
            }
            detail={
              data
                ? `${data.summary.pendingTransactions} pending · ${data.summary.failedTransactions} failed tx`
                : "Checking configurations"
            }
          />
        </div>
      </section>

      {/* Provider information */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {/* Transactions by provider */}
        <div className="min-w-0 border border-[#e6e9e5] bg-white">
          <div className="flex items-center justify-between border-b border-[#edf0ed] px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold tracking-tight text-[#252b28]">
                Transactions by provider
              </h2>
              <p className="mt-1 text-[11px] text-[#929b94]">
                Transaction distribution across gateways
              </p>
            </div>
            <span className="font-mono text-[10px] text-[#a0a9a2]">
              PROVIDERS
            </span>
          </div>

          {!data || data.transactionsByProvider.length === 0 ? (
            <div className="flex min-h-36 items-center justify-center px-5 text-center text-xs text-[#8b948d]">
              {loading
                ? "Loading provider totals…"
                : "No transactions recorded yet."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-[#edf0ed] bg-[#fafbf9] text-[10px] font-semibold uppercase tracking-[0.1em] text-[#89928b]">
                    <th className="px-5 py-3">Provider</th>
                    <th className="px-5 py-3 text-right">Transactions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.transactionsByProvider.map((entry) => (
                    <tr
                      key={entry.provider}
                      className="cursor-pointer border-b border-[#f0f2ef] last:border-0 transition-colors hover:bg-[#f8faf8]"
                      onClick={() =>
                        router.push(
                          `/transactions?provider=${encodeURIComponent(entry.provider)}`,
                        )
                      }
                    >
                      <td className="px-5 py-4 text-xs">
                        <ProviderIndicator provider={entry.provider} />
                      </td>
                      <td className="px-5 py-4 text-right font-mono text-xs font-medium tabular-nums text-[#303a33]">
                        {entry.count.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Provider status */}
        <div className="min-w-0 border border-[#e6e9e5] bg-white">
          <div className="flex items-center justify-between border-b border-[#edf0ed] px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold tracking-tight text-[#252b28]">
                Provider status
              </h2>
              <p className="mt-1 text-[11px] text-[#929b94]">
                Configured payment integrations
              </p>
            </div>
            <Link
              href="/providers"
              className="text-xs font-semibold text-[#176b60] transition-colors hover:text-[#11584f]"
            >
              Manage →
            </Link>
          </div>

          {!data || data.providers.length === 0 ? (
            <div className="flex min-h-36 items-center justify-center px-5 text-center text-xs text-[#8b948d]">
              {loading
                ? "Loading provider configurations…"
                : "No provider configurations found in database."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-[#edf0ed] bg-[#fafbf9] text-[10px] font-semibold uppercase tracking-[0.1em] text-[#89928b]">
                    <th className="px-5 py-3">Provider</th>
                    <th className="px-5 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.providers.map((provider) => (
                    <tr
                      key={provider.provider}
                      className="border-b border-[#f0f2ef] last:border-0"
                    >
                      <td className="px-5 py-4 text-xs">
                        <ProviderIndicator provider={provider.provider} />
                      </td>
                      <td className="px-5 py-4 text-right">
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
        </div>
      </section>

      {/* Recent transactions */}
      <section className="min-w-0 border border-[#e6e9e5] bg-white">
        <div className="flex flex-col justify-between gap-3 border-b border-[#edf0ed] px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-[#252b28]">
              Recent transactions
            </h2>
            <p className="mt-1 text-[11px] text-[#929b94]">
              The latest payment activity across your integrations
            </p>
          </div>

          <Link
            href="/transactions"
            className="inline-flex items-center gap-2 self-start text-xs font-semibold text-[#176b60] transition-colors hover:text-[#11584f] sm:self-center"
          >
            All transactions
            <span aria-hidden="true">→</span>
          </Link>
        </div>

        {!data || data.recentTransactions.length === 0 ? (
          <div className="flex min-h-48 flex-col items-center justify-center px-5 text-center">
            <div className="mb-3 flex h-10 w-10 items-center justify-center border border-[#e6e9e5] bg-[#fafbf9] text-[#89928b]">
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                aria-hidden="true"
              >
                <rect x="3" y="4" width="18" height="16" rx="1" />
                <path d="M3 9h18M8 4v5m8-5v5" strokeLinecap="round" />
              </svg>
            </div>

            <p className="text-xs font-semibold text-[#465149]">
              {loading ? "Loading recent transactions…" : "No transactions yet"}
            </p>

            {!loading && (
              <p className="mt-1.5 text-xs text-[#929b94]">
                Transactions initialised via PayBridge will appear here.
              </p>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead>
                <tr className="border-b border-[#edf0ed] bg-[#fafbf9] text-[10px] font-semibold uppercase tracking-[0.1em] text-[#89928b]">
                  <th className="px-5 py-3.5">Reference</th>
                  <th className="px-5 py-3.5">Provider</th>
                  <th className="px-5 py-3.5 text-right">Amount</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Created</th>
                </tr>
              </thead>

              <tbody>
                {data.recentTransactions.map((tx) => (
                  <tr
                    key={tx.reference}
                    className="cursor-pointer border-b border-[#f0f2ef] last:border-0 transition-colors hover:bg-[#f8faf8]"
                    onClick={() =>
                      router.push(
                        `/transactions/${encodeURIComponent(tx.reference)}`,
                      )
                    }
                  >
                    <td className="px-5 py-4">
                      <span className="font-mono text-[11px] font-medium text-[#3e5147]">
                        {tx.reference}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-xs">
                      <ProviderIndicator provider={tx.provider} />
                    </td>

                    <td className="px-5 py-4 text-right font-mono text-xs font-medium tabular-nums text-[#303a33]">
                      {formatMoney(tx.amountMinor, tx.currency)}
                    </td>

                    <td className="px-5 py-4">
                      <StatusBadge status={tx.status} />
                    </td>

                    <td className="px-5 py-4 text-right text-[11px] tabular-nums text-[#89928b]">
                      {formatRelativeTime(tx.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Footer metadata */}
      <footer className="flex flex-col gap-2 border-t border-[#e6e9e5] pt-4 text-[10px] text-[#9aa29c] sm:flex-row sm:items-center sm:justify-between">
        <span>PAYBRIDGE CONSOLE</span>
        <span className="font-mono tracking-wide">
          PAYMENT INFRASTRUCTURE / OVERVIEW
        </span>
      </footer>
    </div>
  );
}
