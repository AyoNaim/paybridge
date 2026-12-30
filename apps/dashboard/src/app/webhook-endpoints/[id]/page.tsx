
"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";

import { apiClient } from "@/lib/api-client";
import type {
    WebhookEndpointDetailsResponse,
    WebhookDeliveriesResponse,
    WebhookDeliveryRecord,
} from "@/lib/types";
import { useProject } from "@/lib/project-context";

const PAGE_SIZE = 20;

function formatDateTime(value: string | null) {
    if (!value) return "—";

    return new Intl.DateTimeFormat("en", {
        dateStyle: "medium",
        timeStyle: "short",
    }).format(new Date(value));
}

function StatusPill({ status }: { status: string }) {
    const styles: Record<string, string> = {
        delivered: "bg-emerald-50 text-emerald-700 border-emerald-200",
        succeeded: "bg-emerald-50 text-emerald-700 border-emerald-200",
        active: "bg-emerald-50 text-emerald-700 border-emerald-200",
        pending: "bg-amber-50 text-amber-700 border-amber-200",
        processing: "bg-blue-50 text-blue-700 border-blue-200",
        retrying: "bg-orange-50 text-orange-700 border-orange-200",
        failed: "bg-red-50 text-red-700 border-red-200",
        inactive: "bg-gray-100 text-gray-600 border-gray-200",
    };

    const normalized = status.toLowerCase();

    return (
        <span
            className={`inline-flex items-center rounded border px-2 py-1 text-xs font-medium ${styles[normalized] ??
                "bg-gray-100 text-gray-600 border-gray-200"
                }`}
        >
            {status.replaceAll("_", " ")}
        </span>
    );
}

function StatCard({
    label,
    value,
}: {
    label: string;
    value: number;
}) {
    return (
        <div className="border border-gray-200 bg-white p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                {label}
            </p>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-gray-900">
                {value}
            </p>
        </div>
    );
}

export default function WebhookEndpointDetailsPage() {
    const params = useParams();
    const router = useRouter();
    const { activeProjectId } = useProject();

    const endpointId = Array.isArray(params.id) ? params.id[0] : params.id;

    const [details, setDetails] =
        useState<WebhookEndpointDetailsResponse | null>(null);

    const [history, setHistory] =
        useState<WebhookDeliveriesResponse | null>(null);

    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [expandedDelivery, setExpandedDelivery] = useState<string | null>(
        null
    );

    const loadData = useCallback(async () => {
        if (!activeProjectId || !endpointId) {
            setLoading(false);
            return;
        }

        setLoading(true);
        setError("");

        try {
            const [endpointResponse, deliveriesResponse] = await Promise.all([
                apiClient.getWebhookEndpoint(activeProjectId, endpointId),
                apiClient.getWebhookDeliveries(
                    activeProjectId,
                    endpointId,
                    page,
                    PAGE_SIZE
                ),
            ]);

            setDetails(endpointResponse);
            setHistory(deliveriesResponse);
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to load webhook endpoint details."
            );
        } finally {
            setLoading(false);
        }
    }, [activeProjectId, endpointId, page]);

    useEffect(() => {
        void loadData();
    }, [loadData]);

    const endpoint = details?.endpoint;
    const stats = details?.stats;

    const copyToClipboard = async (value: string, label: string) => {
        try {
            await navigator.clipboard.writeText(value);
            setNotice(`${label} copied to clipboard.`);
            window.setTimeout(() => setNotice(""), 3000);
        } catch {
            setError("Unable to copy to clipboard.");
        }
    };

    const toggleEndpoint = async () => {
        if (!activeProjectId || !endpoint) return;

        setActionLoading(true);
        setError("");
        setNotice("");

        try {
            await apiClient.updateWebhookEndpoint(
                activeProjectId,
                endpoint.id,
                { isActive: !endpoint.isActive }
            );

            setNotice(
                endpoint.isActive
                    ? "Webhook endpoint deactivated."
                    : "Webhook endpoint activated."
            );

            await loadData();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to update webhook endpoint."
            );
        } finally {
            setActionLoading(false);
        }
    };

    const deleteEndpoint = async () => {
        if (!activeProjectId || !endpoint) return;

        const confirmed = window.confirm(
            "Delete this webhook endpoint? This action cannot be undone."
        );

        if (!confirmed) return;

        setActionLoading(true);
        setError("");

        try {
            await apiClient.deleteWebhookEndpoint(
                activeProjectId,
                endpoint.id
            );

            router.push("/webhook-endpoints");
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to delete webhook endpoint."
            );
            setActionLoading(false);
        }
    };

    const toggleDelivery = (deliveryId: string) => {
        setExpandedDelivery((current) =>
            current === deliveryId ? null : deliveryId
        );
    };

    if (!activeProjectId) {
        return (
            <div className="p-6">
                <div className="border border-gray-200 bg-white p-8 text-center">
                    <h2 className="text-base font-semibold text-gray-900">
                        No project selected
                    </h2>
                    <p className="mt-2 text-sm text-gray-500">
                        Select a project to view its webhook endpoints.
                    </p>
                </div>
            </div>
        );
    }

    if (loading && !details) {
        return (
            <div className="p-6">
                <div className="animate-pulse space-y-4">
                    <div className="h-5 w-40 bg-gray-200" />
                    <div className="h-28 bg-gray-100" />
                    <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
                        {Array.from({ length: 5 }).map((_, index) => (
                            <div key={index} className="h-24 bg-gray-100" />
                        ))}
                    </div>
                    <div className="h-64 bg-gray-100" />
                </div>
            </div>
        );
    }

    if (error && !details) {
        return (
            <div className="p-6">
                <Link
                    href="/webhook-endpoints"
                    className="text-sm text-[#176b60] hover:underline"
                >
                    ← Back to webhook endpoints
                </Link>

                <div className="mt-6 border border-red-200 bg-red-50 p-5">
                    <p className="text-sm font-medium text-red-700">
                        {error}
                    </p>
                    <button
                        onClick={() => void loadData()}
                        className="mt-3 text-sm font-medium text-red-700 underline"
                    >
                        Try again
                    </button>
                </div>
            </div>
        );
    }

    if (!endpoint || !stats || !history) return null;

    return (
        <div className="space-y-6 p-4 md:p-6">
            {/* Breadcrumb */}
            <div className="flex flex-wrap items-center gap-2 text-sm text-gray-500">
                <Link
                    href="/webhook-endpoints"
                    className="hover:text-[#176b60]"
                >
                    Webhook endpoints
                </Link>
                <span>/</span>
                <span className="text-gray-900">
                    {endpoint.name || "Endpoint details"}
                </span>
            </div>

            {/* Notifications */}
            {notice && (
                <div className="border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                    {notice}
                </div>
            )}

            {error && (
                <div className="flex items-center justify-between gap-4 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    <span>{error}</span>
                    <button
                        onClick={() => setError("")}
                        className="font-medium"
                    >
                        Dismiss
                    </button>
                </div>
            )}

            {/* Header */}
            <div className="flex flex-col justify-between gap-4 border-b border-gray-200 pb-5 md:flex-row md:items-start">
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-3">
                        <h1 className="text-xl font-semibold text-gray-900">
                            {endpoint.name || "Unnamed endpoint"}
                        </h1>
                        <StatusPill
                            status={endpoint.isActive ? "active" : "inactive"}
                        />
                    </div>

                    <p className="mt-2 break-all text-sm text-gray-500">
                        {endpoint.url}
                    </p>

                    <p className="mt-2 text-xs text-gray-400">
                        Created {formatDateTime(endpoint.createdAt)}
                    </p>
                </div>

                <div className="flex flex-wrap gap-2">
                    <button
                        onClick={() =>
                            void copyToClipboard(endpoint.url, "Endpoint URL")
                        }
                        className="border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                    >
                        Copy URL
                    </button>

                    <button
                        onClick={() => void toggleEndpoint()}
                        disabled={actionLoading}
                        className="border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                    >
                        {endpoint.isActive ? "Deactivate" : "Activate"}
                    </button>

                    <button
                        onClick={() => void deleteEndpoint()}
                        disabled={actionLoading}
                        className="border border-red-200 bg-white px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                    >
                        Delete
                    </button>
                </div>
            </div>

            {/* Delivery statistics */}
            <section>
                <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-gray-900">
                        Delivery overview
                    </h2>

                    <button
                        onClick={() => void loadData()}
                        disabled={loading}
                        className="text-sm font-medium text-[#176b60] hover:underline disabled:opacity-50"
                    >
                        {loading ? "Refreshing..." : "Refresh"}
                    </button>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                    <StatCard label="Total deliveries" value={endpoint._count.deliveries} />
                    <StatCard label="Delivered" value={stats.delivered} />
                    <StatCard label="Pending" value={stats.pending} />
                    <StatCard label="Retrying" value={stats.retrying} />
                    <StatCard label="Failed" value={stats.failed} />
                </div>
            </section>

            {/* Endpoint configuration */}
            <section className="border border-gray-200 bg-white">
                <div className="border-b border-gray-200 px-4 py-3">
                    <h2 className="text-sm font-semibold text-gray-900">
                        Endpoint configuration
                    </h2>
                </div>

                <div className="divide-y divide-gray-100">
                    <div className="flex flex-col gap-2 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                                Destination URL
                            </p>
                            <p className="mt-1 break-all text-sm text-gray-800">
                                {endpoint.url}
                            </p>
                        </div>
                        <button
                            onClick={() =>
                                void copyToClipboard(endpoint.url, "Endpoint URL")
                            }
                            className="shrink-0 text-left text-sm font-medium text-[#176b60] hover:underline"
                        >
                            Copy URL
                        </button>
                    </div>

                    <div className="px-4 py-4">
                        <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                            Subscribed events
                        </p>

                        {endpoint.events.length === 0 ? (
                            <p className="mt-2 text-sm text-gray-700">
                                All events
                            </p>
                        ) : (
                            <div className="mt-2 flex flex-wrap gap-2">
                                {endpoint.events.map((event) => (
                                    <span
                                        key={event}
                                        className="border border-gray-200 bg-gray-50 px-2 py-1 font-mono text-xs text-gray-700"
                                    >
                                        {event}
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="grid gap-4 px-4 py-4 sm:grid-cols-2">
                        <div>
                            <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                                Endpoint status
                            </p>
                            <div className="mt-2">
                                <StatusPill
                                    status={endpoint.isActive ? "active" : "inactive"}
                                />
                            </div>
                        </div>

                        <div>
                            <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                                Last updated
                            </p>
                            <p className="mt-2 text-sm text-gray-700">
                                {formatDateTime(endpoint.updatedAt)}
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {/* Delivery history */}
            <section className="border border-gray-200 bg-white">
                <div className="flex flex-col justify-between gap-2 border-b border-gray-200 px-4 py-4 sm:flex-row sm:items-center">
                    <div>
                        <h2 className="text-sm font-semibold text-gray-900">
                            Delivery history
                        </h2>
                        <p className="mt-1 text-xs text-gray-500">
                            Outgoing webhook requests sent to this endpoint.
                        </p>
                    </div>

                    <span className="text-xs text-gray-500">
                        {history.pagination.total} total deliveries
                    </span>
                </div>

                {history.deliveries.length === 0 ? (
                    <div className="px-4 py-14 text-center">
                        <h3 className="text-sm font-medium text-gray-900">
                            No deliveries yet
                        </h3>
                        <p className="mt-2 text-sm text-gray-500">
                            Deliveries will appear here when matching events are
                            received and processed.
                        </p>
                    </div>
                ) : (
                    <>
                        <div className="divide-y divide-gray-100">
                            {history.deliveries.map((delivery) => (
                                <DeliveryRow
                                    key={delivery.id}
                                    delivery={delivery}
                                    expanded={expandedDelivery === delivery.id}
                                    onToggle={() => toggleDelivery(delivery.id)}
                                />
                            ))}
                        </div>

                        {/* Pagination */}
                        <div className="flex flex-col gap-3 border-t border-gray-200 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                            <p className="text-xs text-gray-500">
                                Page {history.pagination.page} of{" "}
                                {Math.max(history.pagination.totalPages, 1)}
                            </p>

                            <div className="flex gap-2">
                                <button
                                    disabled={!history.pagination.hasPreviousPage || loading}
                                    onClick={() => setPage((current) => current - 1)}
                                    className="border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                    Previous
                                </button>

                                <button
                                    disabled={!history.pagination.hasNextPage || loading}
                                    onClick={() => setPage((current) => current + 1)}
                                    className="border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                    Next
                                </button>
                            </div>
                        </div>
                    </>
                )}
            </section>
        </div>
    );
}

function DeliveryRow({
    delivery,
    expanded,
    onToggle,
}: {
    delivery: WebhookDeliveryRecord;
    expanded: boolean;
    onToggle: () => void;
}) {
    const [copied, setCopied] = useState(false);

    const copyPayload = async () => {
        try {
            await navigator.clipboard.writeText(
                JSON.stringify(delivery.webhookEvent.normalizedPayload, null, 2)
            );
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
        } catch {
            setCopied(false);
        }
    };

    return (
        <div>
            <button
                type="button"
                onClick={onToggle}
                className="grid w-full gap-3 px-4 py-4 text-left hover:bg-gray-50 md:grid-cols-[minmax(0,1.5fr)_130px_100px_100px_24px] md:items-center"
            >
                <div className="min-w-0">
                    <p className="truncate font-mono text-sm font-medium text-gray-900">
                        {delivery.webhookEvent.eventType}
                    </p>
                    <p className="mt-1 truncate text-xs text-gray-500">
                        {delivery.id}
                    </p>
                    <p className="mt-1 text-xs text-gray-400">
                        {formatDateTime(delivery.createdAt)}
                    </p>
                </div>

                <div>
                    <StatusPill status={delivery.status} />
                </div>

                <div>
                    <p className="text-xs text-gray-500">HTTP response</p>
                    <p className="mt-1 text-sm font-medium text-gray-800">
                        {delivery.lastResponseStatus ?? "—"}
                    </p>
                </div>

                <div>
                    <p className="text-xs text-gray-500">Attempts</p>
                    <p className="mt-1 text-sm font-medium text-gray-800">
                        {delivery.attemptCount}
                    </p>
                </div>

                <div className="text-right text-gray-400">
                    <span>{expanded ? "−" : "+"}</span>
                </div>
            </button>

            {expanded && (
                <div className="space-y-5 border-t border-gray-100 bg-gray-50 px-4 py-5">
                    {/* Delivery information */}
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        <div>
                            <p className="text-xs text-gray-500">Delivery ID</p>
                            <p className="mt-1 break-all font-mono text-xs text-gray-800">
                                {delivery.id}
                            </p>
                        </div>

                        <div>
                            <p className="text-xs text-gray-500">Delivered at</p>
                            <p className="mt-1 text-sm text-gray-800">
                                {formatDateTime(delivery.deliveredAt)}
                            </p>
                        </div>

                        <div>
                            <p className="text-xs text-gray-500">Next retry</p>
                            <p className="mt-1 text-sm text-gray-800">
                                {formatDateTime(delivery.nextAttemptAt)}
                            </p>
                        </div>
                    </div>

                    {delivery.lastError && (
                        <div className="border border-red-200 bg-red-50 p-3">
                            <p className="text-xs font-semibold text-red-700">
                                Latest delivery error
                            </p>
                            <p className="mt-1 whitespace-pre-wrap break-words text-sm text-red-700">
                                {delivery.lastError}
                            </p>
                        </div>
                    )}

                    {/* Normalized event payload */}
                    <div>
                        <div className="mb-2 flex items-center justify-between gap-3">
                            <div>
                                <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-600">
                                    Event payload
                                </h4>
                                <p className="mt-1 text-xs text-gray-500">
                                    Normalized payload sent to your endpoint.
                                </p>
                            </div>

                            <button
                                onClick={() => void copyPayload()}
                                className="text-xs font-medium text-[#176b60] hover:underline"
                            >
                                {copied ? "Copied" : "Copy JSON"}
                            </button>
                        </div>

                        <pre className="max-h-96 overflow-auto border border-gray-200 bg-white p-4 text-xs leading-5 text-gray-800">
                            {JSON.stringify(
                                delivery.webhookEvent.normalizedPayload,
                                null,
                                2
                            )}
                        </pre>
                    </div>

                    {/* Attempts */}
                    <div>
                        <h4 className="mb-3 text-xs font-semibold uppercase tracking-wide text-gray-600">
                            Delivery attempts ({delivery.attempts.length})
                        </h4>

                        {delivery.attempts.length === 0 ? (
                            <p className="text-sm text-gray-500">
                                No attempt records available.
                            </p>
                        ) : (
                            <div className="space-y-3">
                                {delivery.attempts.map((attempt) => (
                                    <div
                                        key={attempt.id}
                                        className="border border-gray-200 bg-white p-3"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <p className="text-sm font-medium text-gray-900">
                                                Attempt #{attempt.attemptNumber}
                                            </p>

                                            <span className="text-xs text-gray-500">
                                                {formatDateTime(attempt.createdAt)}
                                            </span>
                                        </div>

                                        <div className="mt-3 grid gap-3 sm:grid-cols-3">
                                            <div>
                                                <p className="text-xs text-gray-500">
                                                    HTTP status
                                                </p>
                                                <p className="mt-1 text-sm text-gray-800">
                                                    {attempt.responseStatus ?? "No response"}
                                                </p>
                                            </div>

                                            <div>
                                                <p className="text-xs text-gray-500">
                                                    Duration
                                                </p>
                                                <p className="mt-1 text-sm text-gray-800">
                                                    {attempt.durationMs != null
                                                        ? `${attempt.durationMs} ms`
                                                        : "—"}
                                                </p>
                                            </div>
                                        </div>

                                        {attempt.error && (
                                            <div className="mt-3 border border-red-100 bg-red-50 p-3">
                                                <p className="whitespace-pre-wrap break-words text-xs text-red-700">
                                                    {attempt.error}
                                                </p>
                                            </div>
                                        )}

                                        {attempt.responseBody && (
                                            <details className="mt-3">
                                                <summary className="cursor-pointer text-xs font-medium text-[#176b60]">
                                                    View response body
                                                </summary>
                                                <pre className="mt-2 max-h-48 overflow-auto border border-gray-200 bg-gray-50 p-3 text-xs text-gray-700">
                                                    {attempt.responseBody}
                                                </pre>
                                            </details>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
