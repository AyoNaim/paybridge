"use client";

import { use, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiClient } from "@/lib/api-client";
import { formatDateTime } from "@/lib/formatters";
import type { WebhookEventRecord } from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";
import { JsonViewer } from "@/components/JsonViewer";

function isAuthError(msg: string) {
  const l = msg.toLowerCase();
  return l.includes("authentication") || l.includes("unauthorized") || l.includes("401");
}

export default function WebhookDetailPage({ params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = use(paramsPromise);
  const router = useRouter();
  const [event, setEvent] = useState<WebhookEventRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [replaying, setReplaying] = useState(false);

  const loadEvent = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiClient.getWebhookById(params.id);
      setEvent(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load webhook event.";
      if (isAuthError(msg)) return router.replace("/login");
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [params.id, router]);

  useEffect(() => { void loadEvent(); }, [loadEvent]);

  const handleReplay = async () => {
    if (!event || replaying) return;
    setReplaying(true);
    try {
      await apiClient.replayWebhook(event.id);
      await loadEvent();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Replay failed");
    } finally {
      setReplaying(false);
    }
  };

  if (loading) return <div className="empty-state">Loading event details…</div>;
  if (error || !event) {
    return (
      <div className="alert alert-danger">
        {error || "Event not found"}
        <button className="btn btn-secondary btn-sm" onClick={() => void loadEvent()}>Retry</button>
      </div>
    );
  }

  return (
    <>
      <div className="page-header">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <button className="btn btn-ghost btn-sm -ml-2" onClick={() => router.back()}>← Back</button>
            <span className="text-muted">/</span>
            <span className="text-muted">Webhooks</span>
          </div>
          <h1 className="page-title mono text-xl">{event.id}</h1>
        </div>
        <div className="page-actions">
          <button className="btn btn-primary" disabled={replaying} onClick={handleReplay}>
            {replaying ? "Replaying…" : "Replay Event"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <section className="panel p-0 overflow-hidden">
            <JsonViewer title="Raw Webhook Payload" data={event.payload} />
          </section>

          <section className="panel">
            <h2 className="panel-title">Processing Attempts</h2>
            {event.attempts.length === 0 ? (
              <p className="secondary py-4">No processing attempts recorded yet.</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Attempt Date</th>
                      <th>Response</th>
                      <th>Error Message</th>
                    </tr>
                  </thead>
                  <tbody>
                    {event.attempts.map((attempt) => (
                      <tr key={attempt.id}>
                        <td className="tabular">{formatDateTime(attempt.createdAt)}</td>
                        <td>
                          {attempt.responseStatus ? (
                            <span className={attempt.responseStatus >= 400 ? "text-danger" : "text-success"}>
                              {attempt.responseStatus}
                            </span>
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </td>
                        <td className="text-danger secondary max-w-xs truncate" title={attempt.error ?? ""}>
                          {attempt.error || <span className="text-muted">None</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <section className="panel">
            <h2 className="panel-title">Metadata</h2>
            <dl className="description-list">
              <dt>Status</dt>
              <dd><StatusBadge status={event.status} /></dd>
              <dt>Provider</dt>
              <dd className="capitalize">{event.provider}</dd>
              <dt>Dedup Key</dt>
              <dd className="mono text-xs break-all">{event.dedupKey}</dd>
              <dt>Received At</dt>
              <dd>{formatDateTime(event.createdAt)}</dd>
            </dl>
          </section>
        </div>
      </div>
    </>
  );
}

