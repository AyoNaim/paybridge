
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

function DetailField({
  label,
  children,
  mono = false,
}: {
  label: string;
  children: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 border-b border-[#f0f2ef] py-3 last:border-0 sm:flex-row sm:items-start sm:justify-between sm:gap-5">
      <dt className="shrink-0 text-[11px] text-[#89928b]">{label}</dt>
      <dd
        className={`min-w-0 break-all text-left text-xs text-[#303a33] sm:max-w-[65%] sm:text-right ${mono ? "font-mono tabular-nums" : ""
          }`}
      >
        {children}
      </dd>
    </div>
  );
}

function SectionHeading({
  eyebrow,
  title,
  trailing,
}: {
  eyebrow: string;
  title: string;
  trailing?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf0ed] px-5 py-4">
      <div>
        <p className="mb-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#929b94]">
          {eyebrow}
        </p>
        <h2 className="text-sm font-semibold tracking-tight text-[#252b28]">
          {title}
        </h2>
      </div>
      {trailing}
    </div>
  );
}

export default function TransactionDetailPage() {
  const router = useRouter();
  const params = useParams<{ reference: string }>();
  const reference = decodeURIComponent(params.reference ?? "");

  const [transaction, setTransaction] =
    useState<TransactionRecord | null>(null);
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
        err instanceof Error
          ? err.message
          : "Failed to load transaction.";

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
    <div className="mx-auto w-full max-w-[1440px] space-y-7 pb-10">
      {/* Breadcrumb */}
      <Link
        href="/transactions"
        className="inline-flex items-center gap-2 text-xs font-medium text-[#7b847e] transition-colors hover:text-[#176b60]"
      >
        <svg
          className="h-3.5 w-3.5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden="true"
        >
          <path
            d="m15 18-6-6 6-6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        All transactions
      </Link>

      {/* Page heading */}
      <header className="flex flex-col justify-between gap-5 border-b border-[#e6e9e5] pb-6 xl:flex-row xl:items-end">
        <div className="min-w-0">
          <div className="mb-3 flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[#176b60]" />
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#7b847e]">
              PayBridge / Transactions / Details
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <h1 className="break-all font-mono text-lg font-semibold tracking-[-0.035em] text-[#202723] sm:text-2xl">
              {reference}
            </h1>

            {transaction && <StatusBadge status={transaction.status} />}
          </div>

          <p className="mt-2 text-sm text-[#747e77]">
            Normalized payment record and associated refund entries.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {transaction && (
            <button
              type="button"
              onClick={() => void handleCopyReference()}
              className="inline-flex h-10 items-center justify-center gap-2 border border-[#dfe4df] bg-white px-4 text-xs font-semibold text-[#414b45] transition-colors hover:border-[#aebbb2] hover:bg-[#f8faf8]"
            >
              {copied ? (
                <svg
                  className="h-3.5 w-3.5 text-[#176b60]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path
                    d="m5 12 4 4L19 6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              ) : (
                <svg
                  className="h-3.5 w-3.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  aria-hidden="true"
                >
                  <rect x="8" y="8" width="12" height="12" rx="1" />
                  <path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" />
                </svg>
              )}
              {copied ? "Copied" : "Copy reference"}
            </button>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadTransaction()}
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
            {loading ? "Refreshing" : "Refresh"}
          </button>
        </div>
      </header>

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="flex flex-col justify-between gap-3 border border-[#f0d5d1] bg-[#fff8f7] px-4 py-3 sm:flex-row sm:items-center"
        >
          <div>
            <p className="text-xs font-semibold text-[#9d4035]">
              Unable to retrieve transaction
            </p>
            <p className="mt-1 break-words text-xs text-[#a35c53]">
              {error}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadTransaction()}
            className="shrink-0 self-start text-xs font-semibold text-[#a04439] underline underline-offset-4 hover:text-[#793027] sm:self-center"
          >
            Try again
          </button>
        </div>
      )}

      {/* Loading state */}
      {loading && !transaction && (
        <div className="flex min-h-64 flex-col items-center justify-center border border-[#e6e9e5] bg-white">
          <div className="mb-4 h-6 w-6 animate-spin rounded-full border-2 border-[#dce7e0] border-t-[#176b60]" />
          <p className="text-xs font-medium text-[#465149]">
            Loading transaction details
          </p>
          <p className="mt-1 text-[11px] text-[#929b94]">
            Retrieving normalized payment record…
          </p>
        </div>
      )}

      {/* Transaction content */}
      {transaction && (
        <>
          {/* Transaction summary */}
          <section className="border border-[#e1e7e1] bg-white">
            <div className="grid grid-cols-1 divide-y divide-[#edf0ed] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <div className="p-5 sm:p-6">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#89928b]">
                  Transaction amount
                </p>

                <p className="mt-3 break-words text-2xl font-semibold tracking-[-0.045em] text-[#202723]">
                  {formatMoney(
                    transaction.amountMinor,
                    transaction.currency,
                  )}
                </p>

                <p className="mt-2 font-mono text-[10px] text-[#929b94]">
                  {transaction.amountMinor.toLocaleString()} minor units
                </p>
              </div>

              <div className="p-5 sm:p-6">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#89928b]">
                  Payment provider
                </p>

                <div className="mt-4">
                  <ProviderIndicator provider={transaction.provider} />
                </div>

                <p className="mt-3 font-mono text-[10px] text-[#929b94]">
                  {transaction.currency}
                </p>
              </div>

              <div className="p-5 sm:p-6">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#89928b]">
                  Payment status
                </p>

                <div className="mt-4">
                  <StatusBadge status={transaction.status} />
                </div>

                <p className="mt-3 text-[10px] text-[#929b94]">
                  Normalized PayBridge status
                </p>
              </div>
            </div>
          </section>

          {/* Payment and customer details */}
          <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <div className="min-w-0 border border-[#e6e9e5] bg-white">
              <SectionHeading
                eyebrow="01 / Payment"
                title="Payment details"
                trailing={
                  <span className="text-[10px] font-mono text-[#a0a9a2]">
                    PAYMENT RECORD
                  </span>
                }
              />

              <div className="px-5 py-2">
                <dl>
                  <DetailField label="Amount" mono>
                    {formatMoney(
                      transaction.amountMinor,
                      transaction.currency,
                    )}
                  </DetailField>

                  <DetailField label="Amount in minor units" mono>
                    {transaction.amountMinor.toLocaleString()}
                  </DetailField>

                  <DetailField label="Currency" mono>
                    {transaction.currency}
                  </DetailField>

                  <DetailField label="Provider">
                    <ProviderIndicator provider={transaction.provider} />
                  </DetailField>

                  <DetailField label="Provider transaction ID" mono>
                    {transaction.providerTransactionId ?? "—"}
                  </DetailField>

                  <DetailField label="Paid at" mono>
                    {formatDateTime(transaction.paidAt)}
                  </DetailField>

                  <DetailField label="Created at" mono>
                    {formatDateTime(transaction.createdAt)}
                  </DetailField>

                  <DetailField label="Last updated" mono>
                    {formatDateTime(transaction.updatedAt)}
                  </DetailField>
                </dl>
              </div>
            </div>

            <div className="min-w-0 border border-[#e6e9e5] bg-white">
              <SectionHeading
                eyebrow="02 / Customer"
                title="Customer & identifiers"
                trailing={
                  <span className="text-[10px] font-mono text-[#a0a9a2]">
                    RECORD IDENTITY
                  </span>
                }
              />

              <div className="px-5 py-2">
                <dl>
                  <DetailField label="Customer email">
                    {transaction.customerEmail || "—"}
                  </DetailField>

                  <DetailField label="Customer name">
                    {transaction.customerName ?? "—"}
                  </DetailField>

                  <DetailField label="Internal transaction ID" mono>
                    {transaction.id}
                  </DetailField>

                  <DetailField label="Payment reference" mono>
                    {transaction.reference}
                  </DetailField>
                </dl>
              </div>

              <div className="mx-5 mb-5 border border-[#e8eee9] bg-[#f8faf8] p-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#89928b]">
                  Identity information
                </p>
                <p className="mt-2 text-xs leading-5 text-[#68736b]">
                  These identifiers belong to the normalized transaction
                  record maintained by PayBridge.
                </p>
              </div>
            </div>
          </section>

          {/* Refunds */}
          <section className="min-w-0 border border-[#e6e9e5] bg-white">
            <SectionHeading
              eyebrow="03 / Reconciliation"
              title="Refund history"
              trailing={
                <span className="border border-[#e6e9e5] bg-[#fafbf9] px-2.5 py-1 font-mono text-[10px] text-[#657168]">
                  {transaction.refunds?.length ?? 0} RECORDS
                </span>
              }
            />

            {!transaction.refunds ||
              transaction.refunds.length === 0 ? (
              <div className="flex min-h-36 flex-col items-center justify-center px-5 text-center">
                <p className="text-xs font-semibold text-[#465149]">
                  No refunds recorded
                </p>
                <p className="mt-1.5 text-xs text-[#929b94]">
                  Refund entries associated with this transaction will
                  appear here.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left">
                  <thead>
                    <tr className="border-b border-[#edf0ed] bg-[#fafbf9] text-[10px] font-semibold uppercase tracking-[0.1em] text-[#89928b]">
                      <th className="px-5 py-3.5">
                        Provider refund ID
                      </th>
                      <th className="px-5 py-3.5 text-right">
                        Amount
                      </th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5">Reason</th>
                      <th className="px-5 py-3.5 text-right">
                        Created
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {transaction.refunds.map((refund) => (
                      <tr
                        key={refund.id}
                        className="border-b border-[#f0f2ef] last:border-0"
                      >
                        <td className="px-5 py-4 font-mono text-[11px] text-[#3e5147]">
                          {refund.providerRefundId}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-right font-mono text-xs font-medium tabular-nums text-[#303a33]">
                          {formatMoney(
                            refund.amountMinor,
                            transaction.currency,
                          )}
                        </td>

                        <td className="px-5 py-4">
                          <StatusBadge status={refund.status} />
                        </td>

                        <td className="max-w-[240px] px-5 py-4 text-xs text-[#747e77]">
                          {refund.reason ?? "—"}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-right font-mono text-[11px] text-[#89928b]">
                          {formatDateTime(refund.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Metadata */}
          {transaction.metadata !== null &&
            transaction.metadata !== undefined ? (
            <section className="min-w-0 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#929b94]">
                    04 / Raw data
                  </p>
                  <h2 className="mt-1 text-sm font-semibold text-[#252b28]">
                    Transaction metadata
                  </h2>
                </div>

                <span className="font-mono text-[10px] text-[#929b94]">
                  JSON
                </span>
              </div>

              <JsonViewer
                title="Metadata JSON"
                data={transaction.metadata}
                defaultExpanded={false}
              />
            </section>
          ) : null}
        </>
      )}

      {/* Footer */}
      <footer className="flex flex-col gap-2 border-t border-[#e6e9e5] pt-4 text-[10px] text-[#9aa29c] sm:flex-row sm:items-center sm:justify-between">
        <span>PAYBRIDGE CONSOLE</span>
        <span className="font-mono tracking-wide">
          TRANSACTION INSPECTOR / DETAILS
        </span>
      </footer>
    </div>
  );
}
