"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiClient } from "@/lib/api-client";
import { useProject } from "@/lib/project-context";
import { formatDateTime } from "@/lib/formatters";
import type { WebhookEndpointRecord } from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";

type Notice = {
    type: "success" | "error";
    message: string;
};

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

function NoticeBanner({ notice }: { notice: Notice }) {
    const success = notice.type === "success";

    return (
        <div
            role={success ? "status" : "alert"}
            className={`flex items-start gap-3 border-l-2 px-4 py-3 ${success
                    ? "border-[#43866a] bg-[#f3f7f3] text-[#3c694e]"
                    : "border-[#bd6257] bg-[#fbf4f2] text-[#91483f]"
                }`}
        >
            <span className="mt-px text-[12px] font-semibold">
                {success ? "✓" : "!"}
            </span>
            <p className="text-[12px] leading-5">{notice.message}</p>
        </div>
    );
}

function LoadingState() {
    return (
        <div className="flex min-h-[220px] items-center justify-center border border-[#dfe5de] bg-white">
            <div className="flex items-center gap-3 text-[11px] text-[#818b83]">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#dce5dd] border-t-[#176b60]" />
                Loading webhook endpoints…
            </div>
        </div>
    );
}

function EndpointRow({
    endpoint,
    busy,
    onToggle,
    onDelete,
}: {
    endpoint: WebhookEndpointRecord;
    busy: boolean;
    onToggle: () => void;
    onDelete: () => void;
}) {
    return (
        <article className="min-w-0 border border-[#dfe5de] bg-white">
            <div className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-6">
                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <span
                            className={`h-2 w-2 shrink-0 rounded-full ${endpoint.isActive ? "bg-[#43866a]" : "bg-[#b9c0b9]"
                                }`}
                        />

                        <h3 className="min-w-0 break-words text-[13px] font-semibold text-[#344039]">
                            {endpoint.name || "Unnamed endpoint"}
                        </h3>

                        <StatusBadge
                            status={endpoint.isActive ? "active" : "inactive"}
                        />
                    </div>

                    <p className="mt-2 break-all font-mono text-[10px] leading-5 text-[#718077]">
                        {endpoint.url}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[10px] text-[#89948b]">
                        <span>
                            <span className="font-semibold text-[#59645c]">
                                {endpoint._count.deliveries}
                            </span>{" "}
                            deliveries
                        </span>

                        <span>
                            {endpoint.events.length === 0
                                ? "All events"
                                : `${endpoint.events.length} subscribed events`}
                        </span>

                        <span>Created {formatDateTime(endpoint.createdAt)}</span>
                    </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                    <Link
                        href={`/webhook-endpoints/${endpoint.id}`}
                        className="inline-flex h-8 items-center justify-center border border-[#dce2db] bg-white px-3 text-[10px] font-semibold text-[#465149] transition-colors hover:border-[#b9c9bc] hover:bg-[#f7faf7]"
                    >
                        View details
                    </Link>

                    <button
                        type="button"
                        disabled={busy}
                        onClick={onToggle}
                        className="inline-flex h-8 items-center justify-center border border-[#dce2db] bg-white px-3 text-[10px] font-semibold text-[#465149] transition-colors hover:bg-[#f7faf7] disabled:opacity-50"
                    >
                        {busy
                            ? "Updating…"
                            : endpoint.isActive
                                ? "Deactivate"
                                : "Activate"}
                    </button>

                    <button
                        type="button"
                        disabled={busy}
                        onClick={onDelete}
                        className="inline-flex h-8 items-center justify-center border border-[#eadbd8] bg-white px-3 text-[10px] font-semibold text-[#a34d43] transition-colors hover:bg-[#fbf4f2] disabled:opacity-50"
                    >
                        Delete
                    </button>
                </div>
            </div>
        </article>
    );
}

export default function WebhookEndpointsPage() {
    const router = useRouter();
    const { activeProjectId } = useProject();

    const [endpoints, setEndpoints] = useState<WebhookEndpointRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [busyEndpoint, setBusyEndpoint] = useState<string | null>(null);
    const [notice, setNotice] = useState<Notice | null>(null);

    const loadEndpoints = useCallback(async () => {
        if (!activeProjectId) {
            setEndpoints([]);
            setLoading(false);
            return;
        }

        setLoading(true);
        setError(null);

        try {
            const response = await apiClient.getWebhookEndpoints(activeProjectId);
            setEndpoints(response.endpoints);
        } catch (err) {
            const message =
                err instanceof Error ? err.message : "Failed to load endpoints.";

            if (
                message.toLowerCase().includes("unauthorized") ||
                message.toLowerCase().includes("authentication") ||
                message.includes("401")
            ) {
                router.replace("/login");
                return;
            }

            setError(message);
        } finally {
            setLoading(false);
        }
    }, [activeProjectId, router]);

    useEffect(() => {
        void loadEndpoints();
    }, [loadEndpoints]);

    async function toggleEndpoint(endpoint: WebhookEndpointRecord) {
        if (!activeProjectId || busyEndpoint) return;

        setBusyEndpoint(endpoint.id);
        setNotice(null);

        try {
            const response = await apiClient.updateWebhookEndpoint(
                activeProjectId,
                endpoint.id,
                { isActive: !endpoint.isActive },
            );

            setEndpoints((previous) =>
                previous.map((item) =>
                    item.id === endpoint.id
                        ? { ...item, ...response.endpoint }
                        : item,
                ),
            );

            setNotice({
                type: "success",
                message: `Endpoint ${response.endpoint.isActive ? "activated" : "deactivated"}.`,
            });
        } catch (err) {
            setNotice({
                type: "error",
                message:
                    err instanceof Error ? err.message : "Unable to update endpoint.",
            });
        } finally {
            setBusyEndpoint(null);
        }
    }

    async function deleteEndpoint(endpoint: WebhookEndpointRecord) {
        if (!activeProjectId || busyEndpoint) return;

        const confirmed = window.confirm(
            `Delete "${endpoint.name || endpoint.url}"? This action cannot be undone.`,
        );

        if (!confirmed) return;

        setBusyEndpoint(endpoint.id);
        setNotice(null);

        try {
            await apiClient.deleteWebhookEndpoint(
                activeProjectId,
                endpoint.id,
            );

            setEndpoints((previous) =>
                previous.filter((item) => item.id !== endpoint.id),
            );

            setNotice({
                type: "success",
                message: "Webhook endpoint deleted.",
            });
        } catch (err) {
            setNotice({
                type: "error",
                message:
                    err instanceof Error ? err.message : "Unable to delete endpoint.",
            });
        } finally {
            setBusyEndpoint(null);
        }
    }

    const activeCount = endpoints.filter((item) => item.isActive).length;
    const deliveryCount = endpoints.reduce(
        (total, item) => total + item._count.deliveries,
        0,
    );

    if (!activeProjectId) {
        return (
            <main className="mx-auto w-full max-w-[1280px] space-y-7 pb-10">
                <header className="border-b border-[#e5e8e3] pb-5">
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.13em] text-[#89928b]">
                        Monitoring / Outgoing webhooks
                    </p>
                    <h1 className="text-[25px] font-semibold tracking-[-0.045em] text-[#1c2420]">
                        Outgoing webhooks
                    </h1>
                    <p className="mt-1.5 text-[12px] text-[#727d75]">
                        Send normalized payment events to your application.
                    </p>
                </header>

                <div className="border border-dashed border-[#d6dfd5] bg-white px-6 py-14 text-center">
                    <h2 className="text-[13px] font-semibold text-[#354139]">
                        No project selected
                    </h2>
                    <p className="mx-auto mt-2 max-w-sm text-[11px] leading-5 text-[#879189]">
                        Select a project from the sidebar to manage its outgoing webhook
                        endpoints.
                    </p>
                </div>
            </main>
        );
    }

    return (
        <main className="mx-auto w-full max-w-[1280px] space-y-7 pb-10">
            <header className="flex flex-col justify-between gap-4 border-b border-[#e5e8e3] pb-5 sm:flex-row sm:items-end">
                <div>
                    <div className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.13em] text-[#89928b]">
                        <span>Monitoring</span>
                        <span className="text-[#c3c9c3]">/</span>
                        <span className="text-[#53615a]">Outgoing webhooks</span>
                    </div>

                    <h1 className="text-[25px] font-semibold tracking-[-0.045em] text-[#1c2420]">
                        Outgoing webhooks
                    </h1>

                    <p className="mt-1.5 max-w-xl text-[12px] leading-5 text-[#727d75]">
                        Deliver normalized payment events to your application endpoints.
                        Manage destinations and inspect their delivery activity.
                    </p>
                </div>

                <div className="flex shrink-0 gap-2">
                    <button
                        type="button"
                        onClick={() => void loadEndpoints()}
                        disabled={loading}
                        className="inline-flex h-9 items-center justify-center gap-2 border border-[#dce1db] bg-white px-3 text-[11px] font-semibold text-[#465149] transition-colors hover:border-[#bdc8bf] hover:bg-[#f8faf8] disabled:opacity-50"
                    >
                        <RefreshIcon spinning={loading} />
                        Refresh
                    </button>

                    <Link
                        href="/webhook-endpoints/new"
                        className="inline-flex h-9 items-center justify-center bg-[#176b60] px-4 text-[11px] font-semibold text-white transition-colors hover:bg-[#11584f]"
                    >
                        Add endpoint
                    </Link>
                </div>
            </header>

            {notice && <NoticeBanner notice={notice} />}

            {error && (
                <div
                    role="alert"
                    className="flex flex-col gap-3 border-l-2 border-[#bd6257] bg-[#fbf4f2] px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                    <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-[#91483f]">
                            Unable to load webhook endpoints
                        </p>
                        <p className="mt-1 break-words text-[11px] leading-5 text-[#a45e57]">
                            {error}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={() => void loadEndpoints()}
                        className="h-8 shrink-0 self-start border border-[#e9c7c3] bg-white px-3 text-[10px] font-semibold text-[#9d4941] hover:bg-[#fff0ee] sm:self-center"
                    >
                        Try again
                    </button>
                </div>
            )}

            {loading && endpoints.length === 0 ? (
                <LoadingState />
            ) : (
                <>
                    <section className="flex flex-wrap items-center gap-x-7 gap-y-3 border-b border-[#e5e8e3] pb-4">
                        <div className="flex items-baseline gap-2">
                            <span className="font-mono text-[18px] font-semibold tracking-[-0.04em] text-[#26312a]">
                                {endpoints.length}
                            </span>
                            <span className="text-[10px] text-[#818b83]">Endpoints</span>
                        </div>

                        <span className="hidden h-5 w-px bg-[#e3e7e1] sm:block" />

                        <div className="flex items-baseline gap-2">
                            <span className="font-mono text-[18px] font-semibold tracking-[-0.04em] text-[#43866a]">
                                {activeCount}
                            </span>
                            <span className="text-[10px] text-[#818b83]">Active</span>
                        </div>

                        <span className="hidden h-5 w-px bg-[#e3e7e1] sm:block" />

                        <div className="flex items-baseline gap-2">
                            <span className="font-mono text-[18px] font-semibold tracking-[-0.04em] text-[#26312a]">
                                {deliveryCount}
                            </span>
                            <span className="text-[10px] text-[#818b83]">
                                Recorded deliveries
                            </span>
                        </div>
                    </section>

                    <section className="space-y-3">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <h2 className="text-[13px] font-semibold text-[#344039]">
                                Configured endpoints
                            </h2>
                            <span className="font-mono text-[10px] text-[#9aa39b]">
                                {String(endpoints.length).padStart(2, "0")} configured
                            </span>
                        </div>

                        {endpoints.length > 0 ? (
                            <div className="space-y-3">
                                {endpoints.map((endpoint) => (
                                    <EndpointRow
                                        key={endpoint.id}
                                        endpoint={endpoint}
                                        busy={busyEndpoint === endpoint.id}
                                        onToggle={() => void toggleEndpoint(endpoint)}
                                        onDelete={() => void deleteEndpoint(endpoint)}
                                    />
                                ))}
                            </div>
                        ) : (
                            <div className="border border-[#dfe5de] bg-white px-5 py-9">
                                <h3 className="text-[12px] font-semibold text-[#344039]">
                                    No outgoing endpoints yet
                                </h3>
                                <p className="mt-1.5 max-w-xl text-[11px] leading-5 text-[#818b83]">
                                    Add an endpoint to start delivering normalized PayBridge
                                    events to your application whenever payment activity occurs.
                                </p>

                                <Link
                                    href="/webhook-endpoints/new"
                                    className="mt-4 inline-flex h-8 items-center bg-[#176b60] px-3 text-[10px] font-semibold text-white hover:bg-[#11584f]"
                                >
                                    Create your first endpoint
                                </Link>
                            </div>
                        )}
                    </section>
                </>
            )}

            <footer className="border-t border-[#e5e8e3] pt-4">
                <div className="flex items-start gap-3">
                    <span className="mt-0.5 font-mono text-[10px] text-[#89948b]">
                        i
                    </span>
                    <div>
                        <h3 className="text-[10px] font-semibold text-[#59645c]">
                            Delivery security
                        </h3>
                        <p className="mt-1 max-w-3xl text-[10px] leading-[1.7] text-[#89948b]">
                            Each endpoint receives a signed request. Verify the
                            PayBridge-Signature header against the exact raw request body
                            using the endpoint signing secret. Keep that secret private.
                        </p>
                    </div>
                </div>
            </footer>
        </main>
    );
}