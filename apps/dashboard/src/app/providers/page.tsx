"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiClient } from "@/lib/api-client";
import { formatDateTime } from "@/lib/formatters";
import type { ProviderConfigRecord } from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";

function isAuthError(msg: string) {
  const l = msg.toLowerCase();
  return l.includes("authentication") || l.includes("unauthorized") || l.includes("401");
}

export default function ProvidersPage() {
  const router = useRouter();
  const [providers, setProviders] = useState<ProviderConfigRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toggling, setToggling] = useState<string | null>(null);

  const loadProviders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiClient.getProviders();
      setProviders(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load providers.";
      if (isAuthError(msg)) return router.replace("/login");
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => { void loadProviders(); }, [loadProviders]);

  const toggleStatus = async (providerName: string, currentStatus: boolean) => {
    setToggling(providerName);
    try {
      const updated = await apiClient.updateProviderStatus(providerName, !currentStatus);
      setProviders((prev) => prev.map((p) => (p.provider === providerName ? updated : p)));
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to toggle status");
    } finally {
      setToggling(null);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Payment Providers</h1>
          <p className="page-subtitle">Configure and manage your payment gateway connections.</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-secondary" disabled={loading} onClick={() => void loadProviders()}>
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger">
          {error}
          <button className="btn btn-secondary btn-sm" onClick={() => void loadProviders()}>Retry</button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {loading && providers.length === 0 ? (
          <div className="empty-state md:col-span-2">Loading providers…</div>
        ) : providers.length === 0 ? (
          <div className="empty-state md:col-span-2">
            No providers configured. Add providers to <code>ProviderConfig</code> table in your database.
          </div>
        ) : (
          providers.map((p) => (
            <section key={p.id} className="panel flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold bg-${p.provider.toLowerCase() === 'paystack' ? 'blue-600' : 'orange-500'}`}>
                      {p.provider?.[0]?.toUpperCase()}
                    </div>
                    <div>
                      <h2 className="text-lg font-semibold capitalize">{p.provider}</h2>
                      <p className="text-xs text-muted tabular">ID: {p.id}</p>
                    </div>
                  </div>
                  <StatusBadge status={p.isActive ? "active" : "inactive"} />
                </div>

                <div className="space-y-3 py-4 border-y border-gray-100 dark:border-gray-800 my-4">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted">Webhook Secret</span>
                    <span className={p.hasWebhookSecret ? "text-success" : "text-warning"}>
                      {p.hasWebhookSecret ? "✓ Configured" : "⚠ Missing"}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted">Last Updated</span>
                    <span className="tabular">{formatDateTime(p.updatedAt)}</span>
                  </div>
                </div>
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  className={`btn flex-1 ${p.isActive ? 'btn-secondary' : 'btn-primary'}`}
                  disabled={toggling === p.provider}
                  onClick={() => toggleStatus(p.provider, p.isActive)}
                >
                  {toggling === p.provider ? "Updating…" : p.isActive ? "Deactivate" : "Activate"}
                </button>
                <button className="btn btn-ghost" onClick={() => alert("Provider settings are managed via environment variables and database.")}>
                  Settings
                </button>
              </div>
            </section>
          ))
        )}
      </div>
    </>
  );
}

