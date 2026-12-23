"use client";

import { Suspense, useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { apiClient } from "@/lib/api-client";
import {
  formatDateTime,
  formatMoney,
  formatRelativeTime,
} from "@/lib/formatters";
import type { PaginatedResponse, TransactionRecord } from "@/lib/types";
import { Pagination } from "@/components/Pagination";
import { StatusBadge } from "@/components/StatusBadge";

function isAuthError(message: string): boolean {
  const lower = message.toLowerCase();
  return lower.includes("authentication") || lower.includes("unauthorized") || lower.includes("401");
}

function TransactionsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [page, setPage] = useState(1);
  const [provider, setProvider] = useState(searchParams.get("provider") ?? "");
  const [status, setStatus] = useState(searchParams.get("status") ?? "");
  const [searchInput, setSearchInput] = useState(searchParams.get("search") ?? "");
  const [search, setSearch] = useState(searchParams.get("search") ?? "");

  const [result, setResult] =
    useState<PaginatedResponse<TransactionRecord> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiClient.getTransactions({
        page,
        limit: 20,
        ...(provider ? { provider } : {}),
        ...(status ? { status } : {}),
        ...(search ? { search } : {}),
      });
      setResult(response);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to load transactions.";
      if (isAuthError(message)) {
        router.replace("/login");
        return;
      }
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [page, provider, status, search, router]);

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
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Transactions</h1>
          <p className="page-subtitle">
            Inspect payment references, verification states, and amounts across providers.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={loading}
            onClick={() => void loadTransactions()}
          >
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </div>

      {error ? (
        <div className="alert alert-danger" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => void loadTransactions()}
          >
            Retry
          </button>
        </div>
      ) : null}

      <section className="panel">
        <form className="filter-bar" onSubmit={handleSearchSubmit}>
          <label htmlFor="tx-search" className="sr-only">
            Search transactions
          </label>
          <input
            id="tx-search"
            type="search"
            className="input input-search"
            placeholder="Search reference, email, or provider ID…"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />

          <label htmlFor="tx-provider" className="sr-only">
            Filter by provider
          </label>
          <select
            id="tx-provider"
            className="select"
            value={provider}
            onChange={(e) => {
              setProvider(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All providers</option>
            <option value="paystack">paystack</option>
            <option value="flutterwave">flutterwave</option>
          </select>

          <label htmlFor="tx-status" className="sr-only">
            Filter by status
          </label>
          <select
            id="tx-status"
            className="select"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            <option value="succeeded">succeeded</option>
            <option value="pending">pending</option>
            <option value="processing">processing</option>
            <option value="failed">failed</option>
            <option value="abandoned">abandoned</option>
            <option value="reversed">reversed</option>
          </select>

          <button type="submit" className="btn btn-secondary">
            Search
          </button>

          {hasFilters ? (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={handleClearFilters}
            >
              Clear
            </button>
          ) : null}
        </form>

        {!result || result.data.length === 0 ? (
          <div className="empty-state">
            <p className="empty-state-title">
              {loading ? "Loading transactions…" : "No matching transactions"}
            </p>
            {loading
              ? null
              : hasFilters
                ? "Try adjusting or clearing your active filters."
                : "Transactions initialised via PayBridge will appear here."}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Provider</th>
                  <th>Customer</th>
                  <th className="text-right">Amount</th>
                  <th>Status</th>
                  <th className="text-right">Created</th>
                </tr>
              </thead>
              <tbody>
                {result.data.map((tx) => (
                  <tr
                    key={tx.id}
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
                    <td className="secondary">{tx.customerEmail}</td>
                    <td className="text-right mono">
                      {formatMoney(tx.amountMinor, tx.currency)}
                    </td>
                    <td>
                      <StatusBadge status={tx.status} />
                    </td>
                    <td
                      className="text-right muted tabular"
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

        {result ? (
          <Pagination
            pagination={result.pagination}
            disabled={loading}
            onPageChange={setPage}
          />
        ) : null}
      </section>
    </>
  );
}

export default function TransactionsPage() {
  return (
    <Suspense fallback={<div className="empty-state">Loading transactions…</div>}>
      <TransactionsContent />
    </Suspense>
  );
}
