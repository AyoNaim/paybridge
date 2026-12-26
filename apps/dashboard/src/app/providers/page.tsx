
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiClient } from "@/lib/api-client";
import { useProject } from "@/lib/project-context";
import { formatDateTime } from "@/lib/formatters";
import type { ProviderConfigRecord } from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";

function isAuthError(msg: string) {
  const l = msg.toLowerCase();
  return (
    l.includes("authentication") ||
    l.includes("unauthorized") ||
    l.includes("401")
  );
}

function RefreshIcon({ spinning = false }: { spinning?: boolean }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className={`h-4 w-4 ${spinning ? "animate-spin" : ""}`}
    >
      <path
        d="M16.2 8A6.4 6.4 0 0 0 5.1 4.7L3.8 6M3.8 6V2.8M3.8 6H7M3.8 12A6.4 6.4 0 0 0 14.9 15.3l1.3-1.3m0 0v3.2m0-3.2H13"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ProviderLogo({ provider }: { provider: string }) {
  const normalized = provider.toLowerCase();

  if (normalized === "paystack") {
    return (
      <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#dcebe5] bg-[#edf6f1]">
        <svg viewBox="0 0 40 40" fill="none" className="h-8 w-8" aria-label="Paystack">
          <path
            d="M9 12.5h22M9 18.5h22M9 24.5h16"
            stroke="#00A878"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </svg>
      </div>
    );
  }

  if (normalized === "flutterwave") {
    return (
      <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#f1e5dc] bg-[#fcf3ed]">
        <svg viewBox="0 0 40 40" fill="none" className="h-8 w-8" aria-label="Flutterwave">
          <path
            d="M9 28 18 11h6L15 28H9Z"
            fill="#F5A623"
          />
          <path
            d="m19 28 9-17h6l-9 17h-6Z"
            fill="#F15A24"
          />
        </svg>
      </div>
    );
  }

  return (
    <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#e3e7e2] bg-[#f4f6f3] text-lg font-semibold uppercase text-[#68746c]">
      {provider?.[0] ?? "?"}
    </div>
  );
}

function ReadinessIndicator({
  configured,
  label,
}: {
  configured: boolean;
  label: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <span className="text-[12px] text-[#778279]">{label}</span>
      <span
        className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${configured ? "text-[#34744d]" : "text-[#b07832]"
          }`}
      >
        <span
          className={`h-1.5 w-1.5 rounded-full ${configured ? "bg-[#429765]" : "bg-[#d39a4b]"
            }`}
        />
        {configured ? "Configured" : "Missing"}
      </span>
    </div>
  );
}

function ProviderCard({
  provider,
  toggling,
  onToggle,
}: {
  provider: ProviderConfigRecord;
  toggling: boolean;
  onToggle: () => void;
}) {
  const normalized = provider.provider.toLowerCase();
  const isPaystack = normalized === "paystack";

  return (
    <section className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-[#e2e6e0] bg-white shadow-[0_1px_2px_rgba(20,30,24,0.025)]">
      {/* Provider identity */}
      <div className="flex items-start justify-between gap-3 px-5 py-5">
        <div className="flex min-w-0 items-center gap-3.5">
          <ProviderLogo provider={provider.provider} />

          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold capitalize tracking-[-0.02em] text-[#26312a]">
              {provider.provider}
            </h2>
            <p className="mt-1 truncate font-mono text-[10px] text-[#929b94]">
              {provider.id}
            </p>
          </div>
        </div>

        <StatusBadge status={provider.isActive ? "active" : "inactive"} />
      </div>

      {/* Provider details */}
      <div className="mx-5 border-y border-[#edf0ec]">
        <div className="flex items-center justify-between gap-3 py-3">
          <span className="text-[12px] text-[#778279]">Integration</span>
          <span
            className={`text-[11px] font-semibold ${isPaystack ? "text-[#008f68]" : normalized === "flutterwave" ? "text-[#d66a2e]" : "text-[#59645c]"
              }`}
          >
            {provider.provider}
          </span>
        </div>

        <ReadinessIndicator
          label="Webhook secret"
          configured={provider.hasWebhookSecret}
        />

        <div className="flex items-center justify-between gap-3 border-t border-[#f0f2ef] py-3">
          <span className="text-[12px] text-[#778279]">Last updated</span>
          <span className="text-right text-[11px] tabular-nums text-[#59645c]">
            {formatDateTime(provider.updatedAt)}
          </span>
        </div>
      </div>

      {/* Actions */}
      <div className="mt-auto flex items-center gap-2 px-5 py-4">
        <button
          type="button"
          disabled={toggling}
          onClick={onToggle}
          className={`inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-md px-3 text-[12px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${provider.isActive
              ? "border border-[#dfe4de] bg-white text-[#566259] hover:border-[#cbd4cb] hover:bg-[#f8faf8]"
              : "bg-[#176b60] text-white hover:bg-[#11584f]"
            }`}
        >
          {toggling && (
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
          )}
          {toggling
            ? "Updating…"
            : provider.isActive
              ? "Deactivate provider"
              : "Activate provider"}
        </button>

        <button
          type="button"
          onClick={() =>
            window.alert(
              "Provider settings are managed via environment variables and database."
            )
          }
          className="inline-flex h-9 items-center justify-center rounded-md border border-transparent px-3 text-[11px] font-semibold text-[#778279] transition-colors hover:border-[#e2e6e0] hover:bg-[#f7f9f6] hover:text-[#354139]"
        >
          Settings
        </button>
      </div>
    </section>
  );
}

export default function ProvidersPage() {
  const router = useRouter();
  const { activeProjectId } = useProject();

  const [providers, setProviders] = useState<ProviderConfigRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toggling, setToggling] = useState<string | null>(null);

  if (!activeProjectId) {
    return (
      <main className="mx-auto w-full max-w-[1440px] space-y-6 pb-10">
        <header className="flex flex-col justify-between gap-4 border-b border-[#e5e8e3] pb-5 sm:flex-row sm:items-end">
          <div>
            <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#89928b]">
              <span>Configuration</span>
              <span className="text-[#c3c9c3]">/</span>
              <span className="text-[#53615a]">Providers</span>
            </div>

            <h1 className="text-[25px] font-semibold tracking-[-0.045em] text-[#1c2420]">
              Payment providers
            </h1>

            <p className="mt-1.5 max-w-xl text-[13px] leading-5 text-[#727d75]">
              Select a project to view your payment providers.
            </p>
          </div>
        </header>

        <div className="flex min-h-[260px] flex-col items-center justify-center px-5 py-12 text-center">
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg border border-[#e5eae4] bg-[#f7f9f6] text-[#758279]">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="h-5 w-5"
            >
              <path
                d="M9 12.5h22M9 18.5h22M9 24.5h16M19 28 18 11h6L15 28H9Z"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <p className="text-[13px] font-semibold text-[#354139]">
            No project selected
          </p>

          <p className="mt-1.5 max-w-sm text-[12px] leading-5 text-[#879189]">
            Create or select a project from the sidebar to view providers.
          </p>
        </div>
      </main>
    );
  }

  const loadProviders = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const data = await apiClient.getProviders(activeProjectId);
      setProviders(data);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to load providers.";

      if (isAuthError(msg)) {
        return router.replace("/login");
      }

      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [activeProjectId, router]);

  useEffect(() => {
    void loadProviders();
  }, [loadProviders]);

  const toggleStatus = async (
    providerName: string,
    currentStatus: boolean
  ) => {
    if (toggling || !activeProjectId) return;

    setToggling(providerName);

    try {
      const updated = await apiClient.updateProviderStatus(
        providerName,
        !currentStatus,
        activeProjectId
      );

      setProviders((prev) =>
        prev.map((p) => (p.provider === providerName ? updated : p))
      );
    } catch (err) {
      window.alert(
        err instanceof Error ? err.message : "Failed to toggle status"
      );
    } finally {
      setToggling(null);
    }
  };

  return (
    <main className="mx-auto w-full max-w-[1440px] space-y-6 pb-10">
      {/* Heading */}
      <header className="flex flex-col justify-between gap-4 border-b border-[#e5e8e3] pb-5 sm:flex-row sm:items-end">
        <div>
          <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#89928b]">
            <span>Configuration</span>
            <span className="text-[#c3c9c3]">/</span>
            <span className="text-[#53615a]">Providers</span>
          </div>

          <h1 className="text-[25px] font-semibold tracking-[-0.045em] text-[#1c2420]">
            Payment providers
          </h1>

          <p className="mt-1.5 max-w-xl text-[13px] leading-5 text-[#727d75]">
            Manage your payment gateway connections and inspect their
            configuration readiness.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadProviders()}
          disabled={loading}
          className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-md border border-[#dce1db] bg-white px-3.5 text-[12px] font-semibold text-[#465149] shadow-[0_1px_2px_rgba(20,30,24,0.03)] transition-colors hover:border-[#bdc8bf] hover:bg-[#f8faf8] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshIcon spinning={loading} />
          {loading ? "Refreshing" : "Refresh"}
        </button>
      </header>

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-md border border-[#f0d5d2] bg-[#fff8f7] px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#f9e6e3] text-[12px] font-bold text-[#b64a40]">
              !
            </span>
            <div>
              <p className="text-[12px] font-semibold text-[#983e36]">
                Unable to load payment providers
              </p>
              <p className="mt-0.5 break-words text-[12px] text-[#a45e57]">
                {error}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadProviders()}
            className="h-8 shrink-0 self-start rounded-md border border-[#e9c7c3] bg-white px-3 text-[11px] font-semibold text-[#9d4941] transition-colors hover:bg-[#fff0ee] sm:self-center"
          >
            Try again
          </button>
        </div>
      )}

      {/* Provider summary */}
      {!loading && providers.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-[#e2e6e0] bg-white px-4 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#929b94]">
              Total integrations
            </p>
            <p className="mt-1.5 font-mono text-[22px] font-semibold tracking-[-0.04em] text-[#26312a]">
              {providers.length}
            </p>
          </div>

          <div className="rounded-lg border border-[#e2e6e0] bg-white px-4 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#929b94]">
              Active
            </p>
            <p className="mt-1.5 font-mono text-[22px] font-semibold tracking-[-0.04em] text-[#34744d]">
              {providers.filter((p) => p.isActive).length}
            </p>
          </div>

          <div className="col-span-2 rounded-lg border border-[#e2e6e0] bg-white px-4 py-3 sm:col-span-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#929b94]">
              Missing webhook secrets
            </p>
            <p className="mt-1.5 font-mono text-[22px] font-semibold tracking-[-0.04em] text-[#b07832]">
              {providers.filter((p) => !p.hasWebhookSecret).length}
            </p>
          </div>
        </div>
      )}

      {/* Provider cards */}
      {loading && providers.length === 0 ? (
        <div className="flex min-h-[260px] items-center justify-center rounded-lg border border-[#e2e6e0] bg-white">
          <div className="flex items-center gap-3 text-[12px] text-[#89928b]">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#dce5dd] border-t-[#176b60]" />
            Loading provider configurations…
          </div>
        </div>
      ) : providers.length === 0 ? (
        <div className="flex min-h-[280px] flex-col items-center justify-center rounded-lg border border-dashed border-[#dce2db] bg-white px-5 py-12 text-center">
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg border border-[#e5eae4] bg-[#f7f9f6] text-[#758279]">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="h-5 w-5"
            >
              <path
                d="M4 8h16M6 8V5h12v3M6 8v11h12V8M9 12h6"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <h2 className="text-[13px] font-semibold text-[#354139]">
            No providers configured
          </h2>
          <p className="mt-1.5 max-w-sm text-[12px] leading-5 text-[#879189]">
            Add provider configurations to your{" "}
            <code className="rounded bg-[#f0f3ef] px-1 py-0.5 font-mono text-[11px] text-[#59665c]">
              ProviderConfig
            </code>{" "}
            database table to manage your payment integrations here.
          </p>
        </div>
      ) : (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[12px] font-semibold text-[#455148]">
              Connected integrations
            </h2>
            <span className="text-[10px] text-[#929b94]">
              {providers.length} configured
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {providers.map((provider) => (
              <ProviderCard
                key={provider.id}
                provider={provider}
                toggling={toggling === provider.provider}
                onToggle={() =>
                  void toggleStatus(provider.provider, provider.isActive)
                }
              />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
