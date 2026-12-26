
"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { apiClient } from "@/lib/api-client";
import { useProject } from "@/lib/project-context";
import {
  formatDateTime,
  formatMoney,
  formatRelativeTime,
} from "@/lib/formatters";
import type {
  PaginatedResponse,
  TransactionRecord,
} from "@/lib/types";
import { Pagination } from "@/components/Pagination";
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

  const color =
    name === "paystack"
      ? "bg-[#16a58a]"
      : name === "flutterwave"
        ? "bg-[#f5a623]"
        : "bg-slate-400";

  return (
    <span className="inline-flex items-center gap-2">
      <span
        className={`h-2 w-2 shrink-0 rounded-full ${color}`}
        aria-hidden="true"
      />
      <span className="font-medium capitalize text-[#37433b]">
        {provider}
      </span>
    </span>
  );
}

function SearchIcon() {
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m16 16 4 4" strokeLinecap="round" />
    </svg>
  );
}

function RefreshIcon({ spinning }: { spinning: boolean }) {
  return (
    <svg
      className={`h-3.5 w-3.5 ${spinning ? "animate-spin" : ""}`}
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
  );
}

function TransactionsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { activeProjectId } = useProject();

  const [page, setPage] = useState(1);
  const [provider, setProvider] = useState(
    searchParams.get("provider") ?? "",
  );
  const [status, setStatus] = useState(
    searchParams.get("status") ?? "",
  );
  const [searchInput, setSearchInput] = useState(
    searchParams.get("search") ?? "",
  );
  const [search, setSearch] = useState(
    searchParams.get("search") ?? "",
  );

  const [result, setResult] =
    useState<PaginatedResponse<TransactionRecord> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTransactions = useCallback(async () => {
    if (!activeProjectId) {
      setLoading(false);
      setResult(null);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await apiClient.getTransactions({
        page,
        limit: 20,
        projectId: activeProjectId,
        ...(provider ? { provider } : {}),
        ...(status ? { status } : {}),
        ...(search ? { search } : {}),
      });

      setResult(response);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Failed to load transactions.";

      if (isAuthError(message)) {
        router.replace("/login");
        return;
      }

      setError(message);
    } finally {
      setLoading(false);
    }
  }, [page, provider, status, search, activeProjectId, router]);

  useEffect(() => {
    void loadTransactions();
  }, [loadTransactions]);

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const handleClearFilters = () => {
    setProvider("");
    setStatus("");
    setSearchInput("");
    setSearch("");
    setPage(1);
  };

  const hasFilters = Boolean(provider || status || search);

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-7 pb-10">
      {/* Header */}
      <header className="flex flex-col justify-between gap-5 border-b border-[#e6e9e5] pb-6 sm:flex-row sm:items-end">
        <div>
          <div className="mb-3 flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[#176b60]" />
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#7b847e]">
              PayBridge / Payments
            </span>
          </div>

          <h1 className="text-3xl font-semibold tracking-[-0.055em] text-[#202723] sm:text-[2.35rem]">
            Transactions
          </h1>

          <p className="mt-2 max-w-xl text-sm leading-6 text-[#747e77]">
            Search, inspect and track payment activity across your
            connected providers.
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void loadTransactions()}
          className="inline-flex h-10 items-center justify-center gap-2 self-start border border-[#dfe4df] bg-white px-4 text-xs font-semibold text-[#414b45] transition-colors hover:border-[#aebbb2] hover:bg-[#f8faf8] disabled:cursor-not-allowed disabled:opacity-50 sm:self-auto"
        >
          <RefreshIcon spinning={loading} />
          {loading ? "Refreshing" : "Refresh data"}
        </button>
      </header>

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="flex flex-col justify-between gap-3 border border-[#f0d5d1] bg-[#fff8f7] px-4 py-3 sm:flex-row sm:items-center"
        >
          <div>
            <p className="text-xs font-semibold text-[#9d4035]">
              Unable to load transactions
            </p>
            <p className="mt-1 break-words text-xs text-[#a35c53]">
              {error}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadTransactions()}
            className="shrink-0 self-start text-xs font-semibold text-[#a04439] underline underline-offset-4 hover:text-[#793027] sm:self-center"
          >
            Try again
          </button>
        </div>
      )}

      {/* Main transaction console */}
      <section className="min-w-0 border border-[#e6e9e5] bg-white">
        {/* Section heading */}
        <div className="flex flex-col justify-between gap-3 border-b border-[#edf0ed] px-5 py-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-[#252b28]">
              Payment records
            </h2>
            <p className="mt-1 text-[11px] text-[#929b94]">
              Browse transaction references and payment states
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[#176b60]" />
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#7b847e]">
              Transaction ledger
            </span>
          </div>
        </div>

        {/* Filters */}
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-col gap-3 border-b border-[#edf0ed] bg-[#fafbf9] p-4 sm:p-5"
        >
          <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(220px,1fr)_170px_170px_auto_auto]">
            {/* Search */}
            <div className="relative min-w-0">
              <label htmlFor="tx-search" className="sr-only">
                Search transactions
              </label>

              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#929b94]">
                <SearchIcon />
              </span>

              <input
                id="tx-search"
                type="search"
                placeholder="Search reference, email, or provider ID..."
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                className="h-10 w-full border border-[#e1e6e1] bg-white pl-10 pr-3 text-xs text-[#303a33] outline-none transition-colors placeholder:text-[#a0a8a2] focus:border-[#176b60] focus:ring-2 focus:ring-[#176b60]/10"
              />
            </div>

            {/* Provider filter */}
            <div>
              <label htmlFor="tx-provider" className="sr-only">
                Filter by provider
              </label>

              <select
                id="tx-provider"
                value={provider}
                onChange={(event) => {
                  setProvider(event.target.value);
                  setPage(1);
                }}
                className="h-10 w-full appearance-none border border-[#e1e6e1] bg-white px-3 text-xs text-[#465149] outline-none transition-colors focus:border-[#176b60] focus:ring-2 focus:ring-[#176b60]/10"
              >
                <option value="">All providers</option>
                <option value="paystack">Paystack</option>
                <option value="flutterwave">Flutterwave</option>
              </select>
            </div>

            {/* Status filter */}
            <div>
              <label htmlFor="tx-status" className="sr-only">
                Filter by status
              </label>

              <select
                id="tx-status"
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setPage(1);
                }}
                className="h-10 w-full appearance-none border border-[#e1e6e1] bg-white px-3 text-xs text-[#465149] outline-none transition-colors focus:border-[#176b60] focus:ring-2 focus:ring-[#176b60]/10"
              >
                <option value="">All statuses</option>
                <option value="succeeded">Succeeded</option>
                <option value="pending">Pending</option>
                <option value="processing">Processing</option>
                <option value="failed">Failed</option>
                <option value="abandoned">Abandoned</option>
                <option value="reversed">Reversed</option>
              </select>
            </div>

            <button
              type="submit"
              className="inline-flex h-10 items-center justify-center gap-2 bg-[#176b60] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#11584f]"
            >
              <SearchIcon />
              Search
            </button>

            {hasFilters ? (
              <button
                type="button"
                onClick={handleClearFilters}
                className="inline-flex h-10 items-center justify-center border border-[#e1e6e1] bg-white px-4 text-xs font-semibold text-[#626d65] transition-colors hover:border-[#c6d0c8] hover:bg-[#f5f7f4]"
              >
                Clear filters
              </button>
            ) : null}
          </div>

          {/* Active filter indicators */}
          {hasFilters && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#929b94]">
                Active filters
              </span>

              {provider && (
                <span className="border border-[#dce7e0] bg-[#f0f6f2] px-2 py-1 text-[10px] font-medium text-[#35644e]">
                  Provider: {provider}
                </span>
              )}

              {status && (
                <span className="border border-[#dce7e0] bg-[#f0f6f2] px-2 py-1 text-[10px] font-medium text-[#35644e]">
                  Status: {status}
                </span>
              )}

              {search && (
                <span className="max-w-full truncate border border-[#dce7e0] bg-[#f0f6f2] px-2 py-1 text-[10px] font-medium text-[#35644e]">
                  Search: {search}
                </span>
              )}
            </div>
          )}
        </form>

        {/* Results summary */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#edf0ed] px-5 py-3">
          <span className="text-[11px] text-[#858e88]">
            {loading
              ? "Retrieving transaction records…"
              : result
                ? `${result.data.length.toLocaleString()} records on this page`
                : "No records loaded"}
          </span>

          <span className="font-mono text-[10px] text-[#a0a9a2]">
            {result
              ? `PAGE ${result.pagination.page} / ${result.pagination.totalPages}`
              : "—"}
          </span>
        </div>

        {/* Empty state */}
        {!result || result.data.length === 0 ? (
          <div className="flex min-h-56 flex-col items-center justify-center px-5 text-center">
            <div className="mb-4 flex h-11 w-11 items-center justify-center border border-[#e6e9e5] bg-[#fafbf9] text-[#89928b]">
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

            <p className="text-sm font-semibold text-[#465149]">
              {loading
                ? "Loading transactions…"
                : "No matching transactions"}
            </p>

            <p className="mt-1.5 max-w-sm text-xs leading-5 text-[#929b94]">
              {loading
                ? "Fetching payment records from your connected infrastructure."
                : hasFilters
                  ? "No records match your current filters. Try adjusting or clearing them."
                  : "Transactions initialised via PayBridge will appear here."}
            </p>

            {!loading && hasFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="mt-4 text-xs font-semibold text-[#176b60] underline underline-offset-4 hover:text-[#11584f]"
              >
                Clear all filters
              </button>
            )}
          </div>
        ) : (
          /* Transaction table */
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left">
              <thead>
                <tr className="border-b border-[#edf0ed] bg-[#fafbf9] text-[10px] font-semibold uppercase tracking-[0.1em] text-[#89928b]">
                  <th className="px-5 py-3.5">Transaction reference</th>
                  <th className="px-5 py-3.5">Provider</th>
                  <th className="px-5 py-3.5">Customer</th>
                  <th className="px-5 py-3.5 text-right">Amount</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Created</th>
                </tr>
              </thead>

              <tbody>
                {result.data.map((tx) => (
                  <tr
                    key={tx.id}
                    tabIndex={0}
                    role="link"
                    aria-label={`View transaction ${tx.reference}`}
                    onClick={() =>
                      router.push(
                        `/transactions/${encodeURIComponent(tx.reference)}`,
                      )
                    }
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        router.push(
                          `/transactions/${encodeURIComponent(tx.reference)}`,
                        );
                      }
                    }}
                    className="group cursor-pointer border-b border-[#f0f2ef] outline-none transition-colors last:border-0 hover:bg-[#f7faf7] focus-visible:bg-[#f0f6f2]"
                  >
                    <td className="px-5 py-4">
                      <span className="font-mono text-[11px] font-medium text-[#3e5147] transition-colors group-hover:text-[#176b60]">
                        {tx.reference}
                      </span>
                      <span className="ml-2 text-[10px] text-[#b0b8b1] opacity-0 transition-opacity group-hover:opacity-100">
                        ↗
                      </span>
                    </td>

                    <td className="px-5 py-4 text-xs">
                      <ProviderIndicator provider={tx.provider} />
                    </td>

                    <td className="max-w-[220px] truncate px-5 py-4 text-xs text-[#747e77]">
                      {tx.customerEmail || "—"}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-right font-mono text-xs font-medium tabular-nums text-[#303a33]">
                      {formatMoney(tx.amountMinor, tx.currency)}
                    </td>

                    <td className="px-5 py-4">
                      <StatusBadge status={tx.status} />
                    </td>

                    <td
                      className="whitespace-nowrap px-5 py-4 text-right text-[11px] tabular-nums text-[#89928b]"
                      title={formatDateTime(tx.createdAt)}
                    >
                      {formatRelativeTime(tx.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {result && (
          <div className="border-t border-[#edf0ed] px-4 py-3 sm:px-5">
            <Pagination
              pagination={result.pagination}
              disabled={loading}
              onPageChange={setPage}
            />
          </div>
        )}
      </section>

      {/* Footer */}
      <footer className="flex flex-col gap-2 border-t border-[#e6e9e5] pt-4 text-[10px] text-[#9aa29c] sm:flex-row sm:items-center sm:justify-between">
        <span>PAYBRIDGE CONSOLE</span>
        <span className="font-mono tracking-wide">
          TRANSACTION LEDGER / PAYMENTS
        </span>
      </footer>
    </div>
  );
}

export default function TransactionsPage() {
  const { activeProjectId } = useProject();

  if (!activeProjectId) {
    return (
      <div className="mx-auto w-full max-w-[1440px] space-y-7 pb-10">
        <header className="flex flex-col justify-between gap-5 border-b border-[#e6e9e5] pb-6 sm:flex-row sm:items-end">
          <div>
            <div className="mb-3 flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#176b60]" />
              <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#7b847e]">
                PayBridge / Payments
              </span>
            </div>

            <h1 className="text-3xl font-semibold tracking-[-0.055em] text-[#202723] sm:text-[2.35rem]">
              Transactions
            </h1>

            <p className="mt-2 max-w-xl text-sm leading-6 text-[#747e77]">
              Select a project to view your transaction records.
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
                  d="M3 9h18M8 4v5m8-5v5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
            </div>

            <p className="text-sm font-semibold text-[#465149]">
              No project selected
            </p>

            <p className="mt-1 max-w-sm text-xs leading-5 text-[#929b94]">
              Create or select a project from the sidebar to view transactions.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <Suspense
      fallback={
        <div className="flex min-h-48 items-center justify-center text-xs text-[#89928b]">
          Loading transactions…
        </div>
      }
    >
      <TransactionsContent />
    </Suspense>
  );
}
