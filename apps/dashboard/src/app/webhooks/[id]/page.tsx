
"use client";

import { use, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { apiClient } from "@/lib/api-client";
import { useProject } from "@/lib/project-context";
import { formatDateTime } from "@/lib/formatters";
import type { WebhookEventRecord } from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";
import { JsonViewer } from "@/components/JsonViewer";

function isAuthError(msg: string) {
  const l = msg.toLowerCase();
  return (
    l.includes("authentication") ||
    l.includes("unauthorized") ||
    l.includes("401")
  );
}

function ArrowLeftIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-4 w-4">
      <path
        d="M15.5 10H4.5m0 0 5-5m-5 5 5 5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ReplayIcon({ spinning = false }: { spinning?: boolean }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className={`h-4 w-4 ${spinning ? "animate-spin" : ""}`}
    >
      <path
        d="M16 8a6.2 6.2 0 0 0-10.7-2L4 7.5M4 7.5V3.8m0 3.7h3.7M4 12a6.2 6.2 0 0 0 10.7 2L16 12.5m0 0v3.7m0-3.7h-3.7"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function DetailField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="border-b border-[#edf0ec] py-3 last:border-b-0">
      <dt className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-[#929b94]">
        {label}
      </dt>
      <dd className="min-w-0 text-[12px] leading-5 text-[#3e4942]">
        {children}
      </dd>
    </div>
  );
}

function SectionHeading({
  title,
  description,
  trailing,
}: {
  title: string;
  description?: string;
  trailing?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col justify-between gap-2 border-b border-[#edf0ec] px-4 py-4 sm:flex-row sm:items-center sm:px-5">
      <div>
        <h2 className="text-[13px] font-semibold text-[#29332c]">{title}</h2>
        {description && (
          <p className="mt-0.5 text-[11px] text-[#89928b]">{description}</p>
        )}
      </div>
      {trailing}
    </div>
  );
}

function ProviderIndicator({ provider }: { provider: string }) {
  const normalized = (provider ?? "").toLowerCase();

  return (
    <span className="inline-flex items-center gap-2 text-[12px] font-medium capitalize text-[#465149]">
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

export default function WebhookDetailPage({
  params: paramsPromise,
}: {
  params: Promise<{ id: string }>;
}) {
  const params = use(paramsPromise);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { activeProjectId } = useProject();

  const projectId = searchParams.get("projectId") ?? activeProjectId ?? undefined;

  const [event, setEvent] = useState<WebhookEventRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [replaying, setReplaying] = useState(false);
  const [replayMessage, setReplayMessage] = useState<string | null>(null);

  const loadEvent = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const data = await apiClient.getWebhookById(params.id, projectId);
      setEvent(data);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to load webhook event.";

      if (isAuthError(msg)) {
        return router.replace("/login");
      }

      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [params.id, projectId, router]);

  useEffect(() => {
    void loadEvent();
  }, [loadEvent]);

  const handleReplay = async () => {
    if (!event || replaying) return;

    setReplaying(true);
    setReplayMessage(null);

    try {
      await apiClient.replayWebhook(event.id, projectId);
      setReplayMessage("Replay request accepted. Event details refreshed.");
      await loadEvent();
    } catch (err) {
      setReplayMessage(
        err instanceof Error ? err.message : "Replay failed."
      );
    } finally {
      setReplaying(false);
    }
  };

  if (loading && !event) {
    return (
      <div className="flex min-h-[320px] flex-col items-center justify-center gap-3 text-center">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#dce5dd] border-t-[#176b60]" />
        <p className="text-[12px] text-[#89928b]">Loading webhook details…</p>
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="rounded-lg border border-[#f0d5d2] bg-white p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#fff0ee] text-[13px] font-bold text-[#b64a40]">
            !
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[13px] font-semibold text-[#983e36]">
              Unable to load webhook event
            </h2>
            <p className="mt-1 break-words text-[12px] text-[#a45e57]">
              {error || "Event not found."}
            </p>
            <button
              type="button"
              onClick={() => void loadEvent()}
              className="mt-3 inline-flex h-8 items-center rounded-md border border-[#e9c7c3] px-3 text-[11px] font-semibold text-[#9d4941] transition-colors hover:bg-[#fff5f3]"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <main className="mx-auto w-full max-w-[1440px] space-y-6 pb-10">
      {/* Page heading */}
      <header className="flex flex-col justify-between gap-4 border-b border-[#e5e8e3] pb-5 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <div className="mb-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => router.back()}
              className="inline-flex h-7 items-center gap-1.5 rounded-md pr-2 text-[11px] font-semibold text-[#657168] transition-colors hover:text-[#176b60]"
            >
              <ArrowLeftIcon />
              Back
            </button>
            <span className="text-[11px] text-[#c1c8c1]">/</span>
            <button
              type="button"
              onClick={() => router.push("/webhooks")}
              className="text-[11px] font-medium text-[#7d887f] transition-colors hover:text-[#176b60]"
            >
              Webhooks
            </button>
            <span className="text-[11px] text-[#c1c8c1]">/</span>
            <span className="text-[11px] text-[#a0a8a1]">Event details</span>
          </div>

          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <h1 className="max-w-full break-all font-mono text-[17px] font-semibold tracking-[-0.035em] text-[#202923] sm:text-[20px]">
              {event.id}
            </h1>
            <StatusBadge status={event.status} />
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#849087]">
            <ProviderIndicator provider={event.provider} />
            <span className="text-[#d0d5d0]">·</span>
            <span>Received {formatDateTime(event.createdAt)}</span>
          </div>
        </div>

        <button
          type="button"
          disabled={replaying}
          onClick={handleReplay}
          className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-md bg-[#176b60] px-4 text-[12px] font-semibold text-white shadow-[0_1px_2px_rgba(20,30,24,0.08)] transition-colors hover:bg-[#11584f] disabled:cursor-not-allowed disabled:opacity-55"
        >
          <ReplayIcon spinning={replaying} />
          {replaying ? "Replaying…" : "Replay event"}
        </button>
      </header>

      {/* Replay feedback */}
      {replayMessage && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-md border border-[#dce8df] bg-[#f5faf6] px-4 py-3"
        >
          <span className="mt-0.5 text-[12px] font-bold text-[#34744d]">✓</span>
          <p className="break-words text-[12px] text-[#426b50]">
            {replayMessage}
          </p>
        </div>
      )}

      {/* Main content */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-5">
          {/* Payload */}
          <section className="overflow-hidden rounded-lg border border-[#e2e6e0] bg-white shadow-[0_1px_2px_rgba(20,30,24,0.025)]">
            <SectionHeading
              title="Raw webhook payload"
              description="Original request body received from the payment provider."
              trailing={
                <span className="w-fit rounded border border-[#e5e9e4] bg-[#f8faf7] px-2 py-1 font-mono text-[9px] font-semibold uppercase tracking-[0.08em] text-[#818b83]">
                  JSON
                </span>
              }
            />
            <div className="min-w-0 p-3 sm:p-4">
              <JsonViewer title="Payload" data={event.payload} />
            </div>
          </section>

          {/* Attempts */}
          <section className="overflow-hidden rounded-lg border border-[#e2e6e0] bg-white shadow-[0_1px_2px_rgba(20,30,24,0.025)]">
            <SectionHeading
              title="Processing attempts"
              description="Recorded delivery and processing responses for this event."
              trailing={
                <span className="rounded border border-[#e5e9e4] bg-[#f8faf7] px-2 py-1 font-mono text-[10px] tabular-nums text-[#68746c]">
                  {event.attempts.length}{" "}
                  {event.attempts.length === 1 ? "attempt" : "attempts"}
                </span>
              }
            />

            {event.attempts.length === 0 ? (
              <div className="px-5 py-9 text-center">
                <p className="text-[12px] font-medium text-[#59655c]">
                  No processing attempts recorded
                </p>
                <p className="mt-1 text-[11px] text-[#929b94]">
                  Attempt history will appear here once processing begins.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#edf0ec] bg-[#fbfcfa]">
                      <th className="px-5 py-3 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8a948c]">
                        Attempt date
                      </th>
                      <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8a948c]">
                        Response
                      </th>
                      <th className="px-5 py-3 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8a948c]">
                        Error message
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-[#f0f2ef]">
                    {event.attempts.map((attempt) => {
                      const failed =
                        attempt.responseStatus !== null &&
                        attempt.responseStatus !== undefined &&
                        attempt.responseStatus >= 400;

                      return (
                        <tr key={attempt.id} className="align-top">
                          <td className="whitespace-nowrap px-5 py-3.5 text-[11px] tabular-nums text-[#657168]">
                            {formatDateTime(attempt.createdAt)}
                          </td>

                          <td className="px-4 py-3.5">
                            {attempt.responseStatus ? (
                              <span
                                className={`inline-flex items-center rounded px-2 py-1 font-mono text-[11px] font-semibold tabular-nums ${failed
                                    ? "bg-[#fff1ef] text-[#b64a40]"
                                    : "bg-[#edf6f0] text-[#34744d]"
                                  }`}
                              >
                                {attempt.responseStatus}
                              </span>
                            ) : (
                              <span className="text-[12px] text-[#a0a8a1]">
                                —
                              </span>
                            )}
                          </td>

                          <td className="max-w-[360px] px-5 py-3.5">
                            {attempt.error ? (
                              <span
                                title={attempt.error}
                                className="block truncate text-[11px] leading-5 text-[#a34e46]"
                              >
                                {attempt.error}
                              </span>
                            ) : (
                              <span className="text-[11px] text-[#a0a8a1]">
                                None
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {/* Metadata sidebar */}
        <aside className="min-w-0 space-y-5">
          <section className="overflow-hidden rounded-lg border border-[#e2e6e0] bg-white shadow-[0_1px_2px_rgba(20,30,24,0.025)]">
            <SectionHeading
              title="Event metadata"
              description="Identifiers and receipt information."
            />

            <dl className="px-4 py-1 sm:px-5">
              <DetailField label="Processing status">
                <StatusBadge status={event.status} />
              </DetailField>

              <DetailField label="Provider">
                <ProviderIndicator provider={event.provider} />
              </DetailField>

              <DetailField label="Deduplication key">
                <span className="block break-all font-mono text-[11px] text-[#465149]">
                  {event.dedupKey}
                </span>
              </DetailField>

              <DetailField label="Received at">
                <span className="tabular-nums">
                  {formatDateTime(event.createdAt)}
                </span>
              </DetailField>

              <DetailField label="Event ID">
                <span className="block break-all font-mono text-[10px] text-[#657168]">
                  {event.id}
                </span>
              </DetailField>
            </dl>
          </section>

          <div className="rounded-lg border border-[#e2e6e0] bg-[#f8faf7] p-4">
            <p className="text-[11px] font-semibold text-[#465149]">
              Debugging tip
            </p>
            <p className="mt-1.5 text-[11px] leading-5 text-[#7d887f]">
              Inspect the raw payload and processing attempts before replaying
              an event. Replaying may cause your configured webhook handler to
              receive the event again.
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}
