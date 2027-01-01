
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

function PlusIcon() {
    return (
        <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-4 w-4">
            <path
                d="M10 4v12M4 10h12"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
            />
        </svg>
    );
}

function ArrowUpRightIcon() {
    return (
        <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-3.5 w-3.5">
            <path
                d="M5.5 14.5 14 6m0 0H7m7 0v7"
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
            className={`flex items-start gap-3 border px-4 py-3 ${success
                    ? "border-[#d6e5d9] bg-[#f3f8f3] text-[#38694c]"
                    : "border-[#ead7d3] bg-[#fbf4f2] text-[#91483f]"
                }`}
        >
            <span
                className={`mt-px flex h-4 w-4 shrink-0 items-center justify-center text-[10px] font-bold ${success
                        ? "bg-[#e1eee3] text-[#38694c]"
                        : "bg-[#f3e3df] text-[#91483f]"
                    }`}
                aria-hidden="true"
            >
                {success ? "✓" : "!"}
            </span>
            <p className="text-[11px] leading-5">{notice.message}</p>
        </div>
    );
}

function LoadingState() {
    return (
        <div className="flex min-h-[260px] flex-col items-center justify-center border border-[#e1e6df] bg-white">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#e1e8e1] border-t-[#176b60]" />
            <p className="mt-4 text-[12px] font-medium text-[#536057]">
                Loading endpoints
            </p>
            <p className="mt-1 text-[10px] text-[#929b93]">
                Retrieving project webhook configuration
            </p>
        </div>
    );
}

function Metric({
    label,
    value,
    detail,
    accent = false,
}: {
    label: string;
    value: number;
    detail: string;
    accent?: boolean;
}) {
    return (
        <div className="min-w-0 border-l border-[#e3e8e1] pl-4 first:border-l-0 first:pl-0 sm:pl-5">
            <p className="text-[10px] font-medium uppercase tracking-[0.11em] text-[#879188]">
                {label}
            </p>
            <p
                className={`mt-2 font-mono text-[25px] font-semibold leading-none tracking-[-0.06em] ${accent ? "text-[#176b60]" : "text-[#26312a]"
                    }`}
            >
                {value.toLocaleString()}
            </p>
            <p className="mt-2 text-[10px] text-[#929b93]">{detail}</p>
        </div>
    );
}

function EventList({ events }: { events: string[] }) {
    if (events.length === 0) {
        return (
            <span className="inline-flex items-center border border-[#dce7df] bg-[#f4f8f4] px-2 py-1 text-[9px] font-medium text-[#55715d]">
                All events
            </span>
        );
    }

    const visibleEvents = events.slice(0, 3);
    const remaining = events.length - visibleEvents.length;

    return (
        <div className="flex flex-wrap items-center gap-1.5">
            {visibleEvents.map((event) => (
                <span
                    key={event}
                    className="max-w-full truncate border border-[#e5e8e3] bg-[#f8f9f7] px-2 py-1 font-mono text-[9px] text-[#68756b]"
                    title={event}
                >
                    {event}
                </span>
            ))}
            {remaining > 0 && (
                <span className="text-[9px] text-[#879188]">
                    +{remaining} more
                </span>
            )}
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
        <article className="group border border-[#e0e6df] bg-white transition-colors hover:border-[#c7d4c8]">
            <div className="p-4 sm:px-5 sm:py-5">
                <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                    <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <span
                                className={`h-2 w-2 shrink-0 rounded-full ${endpoint.isActive
                                        ? "bg-[#43866a]"
                                        : "bg-[#b8c0b9]"
                                    }`}
                                aria-hidden="true"
                            />

                            <h3 className="min-w-0 break-words text-[13px] font-semibold tracking-[-0.015em] text-[#27332b]">
                                {endpoint.name || "Unnamed endpoint"}
                            </h3>

                            <StatusBadge
                                status={endpoint.isActive ? "active" : "inactive"}
                            />

                            <span className="font-mono text-[9px] text-[#a0a8a0]">
                                {endpoint.id.slice(0, 8)}
                            </span>
                        </div>

                        <div className="mt-3 flex min-w-0 items-start gap-2">
                            <span className="mt-0.5 shrink-0 text-[#9aa49b]">
                                <svg
                                    viewBox="0 0 20 20"
                                    fill="none"
                                    aria-hidden="true"
                                    className="h-3.5 w-3.5"
                                >
                                    <path
                                        d="M8.2 11.8a3.2 3.2 0 0 0 4.5 0l2.1-2.1a3.2 3.2 0 0 0-4.5-4.5L9.1 6.4m2.7 1.8a3.2 3.2 0 0 0-4.5 0l-2.1 2.1a3.2 3.2 0 0 0 4.5 4.5l1.2-1.2"
                                        stroke="currentColor"
                                        strokeWidth="1.4"
                                        strokeLinecap="round"
                                    />
                                </svg>
                            </span>
                            <p className="min-w-0 break-all font-mono text-[10px] leading-5 text-[#69776d]">
                                {endpoint.url}
                            </p>
                        </div>

                        <div className="mt-4 grid gap-4 border-t border-[#edf0eb] pt-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
                            <div className="min-w-0">
                                <p className="mb-2 text-[9px] font-semibold uppercase tracking-[0.11em] text-[#98a198]">
                                    Subscribed events
                                </p>
                                <EventList events={endpoint.events} />
                            </div>

                            <div className="flex flex-wrap gap-x-5 gap-y-2 text-[10px] text-[#89948b] sm:justify-end">
                                <div>
                                    <span className="font-mono text-[12px] font-semibold text-[#354139]">
                                        {endpoint._count.deliveries.toLocaleString()}
                                    </span>
                                    <span className="ml-1.5">deliveries</span>
                                </div>
                                <div>
                                    <span className="text-[#a0a8a0]">Created </span>
                                    <span className="text-[#657168]">
                                        {formatDateTime(endpoint.createdAt)}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-[#edf0eb] pt-3 xl:border-0 xl:pt-0">
                        <Link
                            href={`/webhook-endpoints/${endpoint.id}`}
                            className="inline-flex h-8 items-center gap-1.5 border border-[#dce3db] bg-white px-3 text-[10px] font-semibold text-[#4b594f] transition-colors hover:border-[#b9c9bc] hover:bg-[#f5f8f5]"
                        >
                            Inspect
                            <ArrowUpRightIcon />
                        </Link>

                        <button
                            type="button"
                            disabled={busy}
                            onClick={onToggle}
                            className="inline-flex h-8 items-center justify-center border border-[#dce3db] bg-white px-3 text-[10px] font-semibold text-[#4b594f] transition-colors hover:bg-[#f5f8f5] disabled:cursor-not-allowed disabled:opacity-50"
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
                            className="inline-flex h-8 items-center justify-center border border-[#eadbd8] bg-white px-3 text-[10px] font-semibold text-[#a34d43] transition-colors hover:border-[#dfc2bd] hover:bg-[#fbf4f2] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            Delete
                        </button>
                    </div>
                </div>
            </div>
        </article>
    );
}

function EmptyState() {
    return (
        <div className="border border-[#e0e6df] bg-white">
            <div className="flex flex-col items-start px-5 py-10 sm:px-8 sm:py-12">
                <div className="flex h-10 w-10 items-center justify-center border border-[#dce8df] bg-[#f3f7f3] text-[#176b60]">
                    <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        aria-hidden="true"
                        className="h-5 w-5"
                    >
                        <path
                            d="M4 7.5h16v11H4zM4 8l8 6 8-6M8 4.5h8"
                            stroke="currentColor"
                            strokeWidth="1.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                    </svg>
                </div>

                <p className="mt-5 text-[13px] font-semibold tracking-[-0.02em] text-[#303c33]">
                    No endpoints configured
                </p>
                <p className="mt-2 max-w-md text-[11px] leading-6 text-[#818c83]">
                    Create your first destination to start delivering normalized
                    PayBridge payment events to your application. You can subscribe
                    to specific event types or receive all events.
                </p>

                <Link
                    href="/webhook-endpoints/new"
                    className="mt-5 inline-flex h-9 items-center gap-2 bg-[#176b60] px-4 text-[10px] font-semibold text-white transition-colors hover:bg-[#11584f]"
                >
                    <PlusIcon />
                    Create endpoint
                </Link>
            </div>
            <div className="border-t border-[#edf0eb] bg-[#fafbf9] px-5 py-3 sm:px-8">
                <p className="font-mono text-[9px] text-[#929b93]">
                    WEBHOOK CONFIGURATION / 00 ENDPOINTS
                </p>
            </div>
        </div>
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
            setError(null);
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
                    err instanceof Error
                        ? err.message
                        : "Unable to update endpoint.",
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
                    err instanceof Error
                        ? err.message
                        : "Unable to delete endpoint.",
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
            <main className="mx-auto w-full max-w-[1280px] space-y-8 pb-10">
                <header className="border-b border-[#e5e8e3] pb-6">
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#89928b]">
                        Monitoring / Webhook infrastructure
                    </p>
                    <h1 className="text-[27px] font-semibold tracking-[-0.05em] text-[#1c2420]">
                        Outgoing webhooks
                    </h1>
                    <p className="mt-2 text-[12px] text-[#727d75]">
                        Manage destinations for normalized payment events.
                    </p>
                </header>

                <div className="border border-dashed border-[#d6dfd5] bg-white px-6 py-16 text-center">
                    <p className="text-[13px] font-semibold text-[#354139]">
                        No project selected
                    </p>
                    <p className="mx-auto mt-2 max-w-sm text-[11px] leading-6 text-[#879189]">
                        Select a project from the sidebar to manage its webhook
                        destinations and delivery configuration.
                    </p>
                </div>
            </main>
        );
    }

    return (
        <main className="mx-auto w-full max-w-[1280px] space-y-7 pb-12">
            <header className="flex flex-col justify-between gap-5 border-b border-[#e2e7e0] pb-6 sm:flex-row sm:items-end">
                <div className="min-w-0">
                    <div className="mb-3 flex items-center gap-2 text-[9px] font-semibold uppercase tracking-[0.15em] text-[#929b93]">
                        <span>Monitoring</span>
                        <span className="text-[#c5ccc5]">/</span>
                        <span className="text-[#526057]">Webhook infrastructure</span>
                    </div>

                    <h1 className="text-[27px] font-semibold tracking-[-0.055em] text-[#202922] sm:text-[30px]">
                        Outgoing webhooks
                    </h1>

                    <p className="mt-2 max-w-xl text-[11px] leading-6 text-[#78847a]">
                        Configure where PayBridge delivers payment events. Manage
                        destinations, subscriptions, and delivery activity.
                    </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                    <button
                        type="button"
                        onClick={() => void loadEndpoints()}
                        disabled={loading}
                        className="inline-flex h-9 items-center justify-center gap-2 border border-[#dce3db] bg-white px-3 text-[10px] font-semibold text-[#4b594f] transition-colors hover:border-[#bdc8bf] hover:bg-[#f7f9f7] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <RefreshIcon spinning={loading} />
                        Refresh
                    </button>

                    <Link
                        href="/webhook-endpoints/new"
                        className="inline-flex h-9 items-center justify-center gap-2 bg-[#176b60] px-4 text-[10px] font-semibold text-white transition-colors hover:bg-[#11584f]"
                    >
                        <PlusIcon />
                        Add endpoint
                    </Link>
                </div>
            </header>

            {notice && <NoticeBanner notice={notice} />}

            {error && (
                <div
                    role="alert"
                    className="flex flex-col gap-3 border border-[#ead7d3] bg-[#fbf4f2] px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                    <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-[#91483f]">
                            Unable to load webhook endpoints
                        </p>
                        <p className="mt-1 break-words text-[10px] leading-5 text-[#a45e57]">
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
                    <section className="grid grid-cols-2 gap-y-5 border-b border-[#e2e7e0] pb-6 sm:grid-cols-3">
                        <Metric
                            label="Total endpoints"
                            value={endpoints.length}
                            detail="Configured destinations"
                        />
                        <Metric
                            label="Active endpoints"
                            value={activeCount}
                            detail="Currently enabled"
                            accent
                        />
                        <div className="col-span-2 sm:col-span-1">
                            <Metric
                                label="Deliveries"
                                value={deliveryCount}
                                detail="Recorded delivery attempts"
                            />
                        </div>
                    </section>

                    <section className="space-y-4">
                        <div className="flex flex-wrap items-end justify-between gap-3">
                            <div>
                                <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#98a198]">
                                    Configuration
                                </p>
                                <h2 className="mt-1 text-[14px] font-semibold tracking-[-0.025em] text-[#344039]">
                                    Endpoint destinations
                                </h2>
                            </div>

                            <span className="font-mono text-[10px] text-[#929b93]">
                                {String(endpoints.length).padStart(2, "0")}{" "}
                                {endpoints.length === 1 ? "ENDPOINT" : "ENDPOINTS"}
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
                            <EmptyState />
                        )}
                    </section>
                </>
            )}

            <footer className="border-t border-[#e3e8e1] pt-5">
                <div className="flex items-start gap-3">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center border border-[#dce5dc] font-mono text-[10px] text-[#647568]">
                        i
                    </span>
                    <div>
                        <h3 className="text-[10px] font-semibold text-[#536057]">
                            Webhook signing and verification
                        </h3>
                        <p className="mt-1 max-w-3xl text-[10px] leading-[1.8] text-[#89948b]">
                            Each outgoing endpoint receives a signed request. Verify
                            the PayBridge-Signature header against the exact raw
                            request body using that endpoint's signing secret.
                            Never expose the signing secret in client-side code.
                        </p>
                    </div>
                </div>
            </footer>
        </main>
    );
}
