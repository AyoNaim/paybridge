"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";

import { apiClient } from "@/lib/api-client";
import { formatDateTime, formatMoney } from "@/lib/formatters";
import type { TransactionRecord } from "@/lib/types";
import { JsonViewer } from "@/components/JsonViewer";
import { StatusBadge } from "@/components/StatusBadge";

function isAuthError(message: string): boolean {
  const lower = message.toLowerCase();
  return lower.includes("authentication") || lower.includes("unauthorized") || lower.includes("401");
}

export default function TransactionDetailPage() {
  const router = useRouter();
  const params = useParams<{ reference: string }>();
  const reference = decodeURIComponent(params.reference ?? "");

  const [transaction, setTransaction] = useState<TransactionRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const loadTransaction = useCallback(async () => {
    if (!reference) {
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const record = await apiClient.getTransactionByReference(reference);
      setTransaction(record);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to load transaction.";
      if (isAuthError(message)) {
        router.replace("/login");
        return;
      }
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [reference, router]);

  useEffect(() => {
    void loadTransaction();
  }, [loadTransaction]);

  const handleCopyReference = async () => {
    if (!transaction) {
      return;
    }
    try {
      await navigator.clipboard.writeText(transaction.reference);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      <Link href="/transactions" className="back-link">
        <span aria-hidden="true">←</span>
        Back to transactions
      </Link>

      <div className="page-header">
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <h1 className="page-title mono" style={{ fontSize: 18 }}>
              {reference}
            </h1>
            {transaction ? <StatusBadge status={transaction.status} /> : null}
          </div>
          <p className="page-subtitle">
            Normalized transaction record and associated refund entries.
          </p>
        </div>

        <div className="page-actions">
          {transaction ? (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void handleCopyReference()}
            >
              {copied ? "Copied" : "Copy reference"}
            </button>
          ) : null}
          <button
            type="button"
            className="btn btn-secondary"
            disabled={loading}
            onClick={() => void loadTransaction()}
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
            onClick={() => void loadTransaction()}
          >
            Retry
          </button>
        </div>
      ) : null}

      {loading && !transaction ? (
        <div className="panel">
          <div className="empty-state">Loading transaction details…</div>
        </div>
      ) : null}

      {transaction ? (
        <>
          <div className="detail-grid">
            <section className="panel">
              <div className="panel-header">
                <h2 className="panel-title">Payment details</h2>
                <span className="provider-tag">
                  <span
                    className={`provider-dot provider-dot-${transaction.provider.toLowerCase()}`}
                    aria-hidden="true"
                  />
                  {transaction.provider}
                </span>
              </div>
              <div className="panel-body">
                <dl className="meta-list">
                  <dt>Amount</dt>
                  <dd className="mono">
                    {formatMoney(transaction.amountMinor, transaction.currency)}{" "}
                    <span className="muted">
                      ({transaction.amountMinor} minor)
                    </span>
                  </dd>

                  <dt>Currency</dt>
                  <dd className="mono">{transaction.currency}</dd>

                  <dt>Provider ID</dt>
                  <dd className="mono">
                    {transaction.providerTransactionId ?? "—"}
                  </dd>

                  <dt>Paid at</dt>
                  <dd className="mono">{formatDateTime(transaction.paidAt)}</dd>

                  <dt>Created at</dt>
                  <dd className="mono">{formatDateTime(transaction.createdAt)}</dd>

                  <dt>Updated at</dt>
                  <dd className="mono">{formatDateTime(transaction.updatedAt)}</dd>
                </dl>
              </div>
            </section>

            <section className="panel">
              <div className="panel-header">
                <h2 className="panel-title">Customer & identifiers</h2>
              </div>
              <div className="panel-body">
                <dl className="meta-list">
                  <dt>Email</dt>
                  <dd>{transaction.customerEmail}</dd>

                  <dt>Name</dt>
                  <dd>{transaction.customerName ?? "—"}</dd>

                  <dt>Internal ID</dt>
                  <dd className="mono muted">{transaction.id}</dd>

                  <dt>Reference</dt>
                  <dd className="mono">{transaction.reference}</dd>
                </dl>
              </div>
            </section>
          </div>

          <section className="panel" style={{ marginBottom: 16 }}>
            <div className="panel-header">
              <h2 className="panel-title">
                Refunds ({transaction.refunds?.length ?? 0})
              </h2>
            </div>
            {!transaction.refunds || transaction.refunds.length === 0 ? (
              <div className="empty-state">
                No refunds recorded for this transaction.
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Provider refund ID</th>
                      <th className="text-right">Amount</th>
                      <th>Status</th>
                      <th>Reason</th>
                      <th className="text-right">Created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transaction.refunds.map((refund) => (
                      <tr key={refund.id}>
                        <td className="mono">{refund.providerRefundId}</td>
                        <td className="text-right mono">
                          {formatMoney(refund.amountMinor, transaction.currency)}
                        </td>
                        <td>
                          <StatusBadge status={refund.status} />
                        </td>
                        <td className="secondary">{refund.reason ?? "—"}</td>
                        <td className="text-right muted mono">
                          {formatDateTime(refund.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {transaction.metadata !== null && transaction.metadata !== undefined ? (
            <JsonViewer
              title="Metadata JSON"
              data={transaction.metadata}
              defaultExpanded={false}
            />
          ) : null}
        </>
      ) : null}
    </>
  );
}
