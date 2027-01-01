
"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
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
        delivered: "border-emerald-200 bg-emerald-50 text-emerald-700",
        succeeded: "border-emerald-200 bg-emerald-50 text-emerald-700",
        active: "border-emerald-200 bg-emerald-50 text-emerald-700",
        pending: "border-amber-200 bg-amber-50 text-amber-700",
        processing: "border-blue-200 bg-blue-50 text-blue-700",
        retrying: "border-orange-200 bg-orange-50 text-orange-700",
        failed: "border-red-200 bg-red-50 text-red-700",
        inactive: "border-gray-200 bg-gray-100 text-gray-600",
    };

    const normalized = status.toLowerCase();

    return (
        <span
            className={`inline-flex items-center gap-1.5 border px-2 py-1 text-[11px] font-semibold capitalize tracking-wide ${styles[normalized] ?? "border-gray-200 bg-gray-100 text-gray-600"
                }`}
        >
            <span
                className={`h-1.5 w-1.5 rounded-full ${normalized === "delivered" ||
                        normalized === "succeeded" ||
                        normalized === "active"
                        ? "bg-emerald-500"
                        : normalized === "failed"
                            ? "bg-red-500"
                            : normalized === "pending" ||
                                normalized === "retrying"
                                ? "bg-amber-500"
                                : "bg-current opacity-50"
                    }`}
                aria-hidden="true"
            />
            {status.replaceAll("_", " ")}
        </span>
    );
}

function SectionHeading({
    eyebrow,
    title,
    description,
    action,
}: {
    eyebrow?: string;
    title: string;
    description?: string;
    action?: ReactNode;
}) {
    return (
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
                {eyebrow && (
                    <p className="mb-1 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#176b60]">
                        {eyebrow}
                    </p>
                )}
                <h2 className="text-sm font-semibold tracking-tight text-[#191d1b]">
                    {title}
                </h2>
                {description && (
                    <p className="mt-1 text-xs leading-5 text-[#737d76]">
                        {description}
                    </p>
                )}
            </div>
            {action}
        </div>
    );
}

function StatCard({
    label,
    value,
    detail,
    tone = "neutral",
}: {
    label: string;
    value: number;
    detail?: string;
    tone?: "neutral" | "success" | "warning" | "danger";
}) {
    const valueColors = {
        neutral: "text-[#191d1b]",
        success: "text-emerald-700",
        warning: "text-amber-700",
        danger: "text-red-700",
    };

    return (
        <div className="min-w-0 border border-[#e5e8e3] bg-white px-4 py-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-[#818a83]">
                {label}
            </p>
            <p className={`mt-2 text-2xl font-semibold tracking-tight tabular-nums ${valueColors[tone]}`}>
                {value.toLocaleString()}
            </p>
            {detail && (
                <p className="mt-1 text-[11px] text-[#929a94]">{detail}</p>
            )}
        </div>
    );
}

function CopyButton({
    value,
    label = "Copy",
    successLabel = "Copied",
    onError,
}: {
    value: string;
    label?: string;
    successLabel?: string;
    onError?: () => void;
}) {
    const [copied, setCopied] = useState(false);

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
        } catch {
            onError?.();
        }
    };

    return (
        <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-[#176b60] transition-colors hover:text-[#11584f]"
        >
            {copied ? (
                <>
                    <svg viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5" aria-hidden="true">
                        <path d="m3 8 3.2 3.2L13 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    {successLabel}
                </>
            ) : (
                <>
                    <svg viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5" aria-hidden="true">
                        <rect x="5.25" y="5.25" width="7.5" height="8" rx="1" stroke="currentColor" strokeWidth="1.2" />
                        <path d="M10.5 5.25V3.75a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1H5.25" stroke="currentColor" strokeWidth="1.2" />
                    </svg>
                    {label}
                </>
            )}
        </button>
    );
}

function DetailItem({
    label,
    children,
}: {
    label: string;
    children: ReactNode;
}) {
    return (
        <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#929a94]">
                {label}
            </p>
            <div className="mt-1.5 text-sm text-[#343b36]">{children}</div>
        </div>
    );
}

function NoticeBanner({
    message,
    type,
    onDismiss,
}: {
    message: string;
    type: "success" | "error";
    onDismiss?: () => void;
}) {
    const isSuccess = type === "success";

    return (
        <div
            role={isSuccess ? "status" : "alert"}
            className={`flex items-start justify-between gap-4 border px-4 py-3 text-sm ${isSuccess
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-red-200 bg-red-50 text-red-700"
                }`}
        >
            <div className="flex min-w-0 items-start gap-2.5">
                <span className="mt-0.5 shrink-0 font-semibold">
                    {isSuccess ? "✓" : "!"}
                </span>
                <p className="break-words">{message}</p>
            </div>
            {onDismiss && (
                <button
                    type="button"
                    onClick={onDismiss}
                    aria-label="Dismiss notification"
                    className="shrink-0 text-current opacity-70 hover:opacity-100"
                >
                    ×
                </button>
            )}
        </div>
    );
}

function LoadingState() {
    return (
        <div className="animate-pulse space-y-6">
            <div className="h-4 w-48 bg-[#e9ece8]" />
            <div className="h-28 bg-[#eef0ed]" />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {Array.from({ length: 5 }).map((_, index) => (
                    <div key={index} className="h-24 bg-[#eef0ed]" />
                ))}
            </div>
            <div className="h-56 bg-[#eef0ed]" />
            <div className="h-64 bg-[#eef0ed]" />
        </div>
    );
}

function DeliveryRow({
    delivery,
    expanded,
    onToggle,
    onCopyError,
}: {
    delivery: WebhookDeliveryRecord;
    expanded: boolean;
    onToggle: () => void;
    onCopyError: () => void;
}) {
    const payload = JSON.stringify(delivery.webhookEvent.normalizedPayload, null, 2);

    return (
        <div className="group">
            <button
                type="button"
                onClick={onToggle}
                aria-expanded={expanded}
                className={`grid w-full gap-3 px-4 py-4 text-left transition-colors hover:bg-[#f8f9f7] md:grid-cols-[minmax(0,1.5fr)_130px_100px_90px_20px] md:items-center ${expanded ? "bg-[#f8f9f7]" : "bg-white"
                    }`}
            >
                <div className="min-w-0">
                    <p className="truncate font-mono text-[13px] font-semibold text-[#252c27]">
                        {delivery.webhookEvent.eventType}
                    </p>
                    <p className="mt-1 truncate font-mono text-[10px] text-[#929a94]">
                        {delivery.id}
                    </p>
                    <p className="mt-1 text-[11px] text-[#818a83]">
                        {formatDateTime(delivery.createdAt)}
                    </p>
                </div>

                <div>
                    <span className="mb-1 block text-[10px] text-[#929a94] md:hidden">Status</span>
                    <StatusPill status={delivery.status} />
                </div>

                <div>
                    <p className="text-[10px] text-[#929a94]">HTTP response</p>
                    <p className="mt-1 font-mono text-sm font-medium tabular-nums text-[#343b36]">
                        {delivery.lastResponseStatus ?? "—"}
                    </p>
                </div>

                <div>
                    <p className="text-[10px] text-[#929a94]">Attempts</p>
                    <p className="mt-1 text-sm font-medium tabular-nums text-[#343b36]">
                        {delivery.attemptCount}
                    </p>
                </div>

                <div className="flex justify-end text-[#929a94]">
                    <svg viewBox="0 0 16 16" fill="none" className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`} aria-hidden="true">
                        <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                </div>
            </button>

            {expanded && (
                <div className="space-y-6 border-t border-[#e7eae5] bg-[#f8f9f7] px-4 py-5">
                    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                        <DetailItem label="Delivery ID">
                            <span className="break-all font-mono text-xs">{delivery.id}</span>
                        </DetailItem>
                        <DetailItem label="Delivered at">{formatDateTime(delivery.deliveredAt)}</DetailItem>
                        <DetailItem label="Next retry">{formatDateTime(delivery.nextAttemptAt)}</DetailItem>
                    </div>

                    {delivery.lastError && (
                        <div className="border border-red-200 bg-red-50 p-3">
                            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-red-700">
                                Latest delivery error
                            </p>
                            <p className="mt-2 whitespace-pre-wrap break-words text-xs leading-5 text-red-700">
                                {delivery.lastError}
                            </p>
                        </div>
                    )}

                    <div className="min-w-0">
                        <div className="mb-2 flex flex-wrap items-end justify-between gap-3">
                            <div>
                                <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-[#626d65]">Event payload</p>
                                <p className="mt-1 text-xs text-[#929a94]">Normalized payload sent to your endpoint.</p>
                            </div>
                            <CopyButton value={payload ?? "null"} label="Copy JSON" onError={onCopyError} />
                        </div>
                        <pre className="max-h-96 overflow-auto border border-[#e2e6e0] bg-white p-4 font-mono text-[11px] leading-[1.7] text-[#343b36]">
                            {payload ?? "null"}
                        </pre>
                    </div>

                    <div>
                        <div className="mb-3 flex items-center justify-between gap-3">
                            <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-[#626d65]">Delivery attempts</p>
                            <span className="font-mono text-[11px] text-[#929a94]">{delivery.attempts.length} records</span>
                        </div>

                        {delivery.attempts.length === 0 ? (
                            <p className="border border-[#e5e8e3] bg-white px-4 py-5 text-xs text-[#818a83]">
                                No attempt records available.
                            </p>
                        ) : (
                            <div className="space-y-2">
                                {delivery.attempts.map((attempt) => (
                                    <div key={attempt.id} className="border border-[#e5e8e3] bg-white p-4">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <p className="text-xs font-semibold text-[#252c27]">Attempt #{attempt.attemptNumber}</p>
                                            <span className="text-[11px] text-[#929a94]">{formatDateTime(attempt.createdAt)}</span>
                                        </div>

                                        <div className="mt-4 grid gap-4 sm:grid-cols-3">
                                            <DetailItem label="HTTP status">{attempt.responseStatus ?? "No response"}</DetailItem>
                                            <DetailItem label="Duration">{attempt.durationMs != null ? `${attempt.durationMs} ms` : "—"}</DetailItem>
                                        </div>

                                        {attempt.error && (
                                            <div className="mt-4 border-l-2 border-red-400 bg-red-50 px-3 py-2.5">
                                                <p className="whitespace-pre-wrap break-words text-xs leading-5 text-red-700">{attempt.error}</p>
                                            </div>
                                        )}

                                        {attempt.responseBody && (
                                            <details className="mt-4 border-t border-[#edf0eb] pt-3">
                                                <summary className="cursor-pointer text-xs font-semibold text-[#176b60] hover:text-[#11584f]">
                                                    View response body
                                                </summary>
                                                <pre className="mt-3 max-h-48 overflow-auto border border-[#e5e8e3] bg-[#f8f9f7] p-3 font-mono text-[11px] leading-5 text-[#535d57]">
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

export default function WebhookEndpointDetailsPage() {
    const params = useParams();
    const router = useRouter();
    const { activeProjectId } = useProject();

    const endpointId = Array.isArray(params.id) ? params.id[0] : params.id;

    const [details, setDetails] = useState<WebhookEndpointDetailsResponse | null>(null);
    const [history, setHistory] = useState<WebhookDeliveriesResponse | null>(null);
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);
    const [rotatingSecret, setRotatingSecret] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [expandedDelivery, setExpandedDelivery] = useState<string | null>(null);
    const [signingSecret, setSigningSecret] = useState<string | null>(null);
    const [showSigningSecret, setShowSigningSecret] = useState(false);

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
                apiClient.getWebhookDeliveries(activeProjectId, endpointId, page, PAGE_SIZE),
            ]);

            setDetails(endpointResponse);
            setHistory(deliveriesResponse);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Unable to load webhook endpoint details.");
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

    const rotateSigningSecret = async () => {
        if (!activeProjectId || !endpoint || rotatingSecret || actionLoading) return;

        const confirmed = window.confirm(
            "Regenerate this endpoint's signing secret?\n\nThe current secret will immediately stop working. Any application using it must be updated with the new secret."
        );

        if (!confirmed) return;

        setRotatingSecret(true);
        setError("");
        setNotice("");
        setSigningSecret(null);
        setShowSigningSecret(false);

        try {
            const result = await apiClient.rotateWebhookEndpointSecret(
                activeProjectId,
                endpoint.id
            );

            setSigningSecret(result.signingSecret);
            setNotice("A new signing secret has been generated. Copy it now; it will only be shown here once.");
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to regenerate the signing secret."
            );
        } finally {
            setRotatingSecret(false);
        }
    };

    const toggleEndpoint = async () => {
        if (!activeProjectId || !endpoint || actionLoading || rotatingSecret) return;

        setActionLoading(true);
        setError("");
        setNotice("");

        try {
            await apiClient.updateWebhookEndpoint(activeProjectId, endpoint.id, {
                isActive: !endpoint.isActive,
            });

            setNotice(
                endpoint.isActive
                    ? "Webhook endpoint deactivated."
                    : "Webhook endpoint activated."
            );

            await loadData();
        } catch (err) {
            setError(err instanceof Error ? err.message : "Unable to update webhook endpoint.");
        } finally {
            setActionLoading(false);
        }
    };

    const deleteEndpoint = async () => {
        if (!activeProjectId || !endpoint || actionLoading || rotatingSecret) return;

        const confirmed = window.confirm(
            "Delete this webhook endpoint? This action cannot be undone."
        );

        if (!confirmed) return;

        setActionLoading(true);
        setError("");

        try {
            await apiClient.deleteWebhookEndpoint(activeProjectId, endpoint.id);
            router.push("/webhook-endpoints");
        } catch (err) {
            setError(err instanceof Error ? err.message : "Unable to delete webhook endpoint.");
            setActionLoading(false);
        }
    };

    const toggleDelivery = (deliveryId: string) => {
        setExpandedDelivery((current) => current === deliveryId ? null : deliveryId);
    };

    if (!activeProjectId) {
        return (
            <div className="mx-auto max-w-5xl p-4 md:p-6">
                <div className="border border-[#e5e8e3] bg-white px-6 py-14 text-center">
                    <div className="mx-auto flex h-10 w-10 items-center justify-center border border-[#e5e8e3] bg-[#f8f9f7] text-[#737d76]">
                        <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
                            <rect x="3" y="5" width="18" height="14" rx="1" stroke="currentColor" strokeWidth="1.5" />
                            <path d="M3 10h18" stroke="currentColor" strokeWidth="1.5" />
                        </svg>
                    </div>
                    <h2 className="mt-4 text-sm font-semibold text-[#252c27]">No project selected</h2>
                    <p className="mt-2 text-xs text-[#818a83]">Select a project to view its webhook endpoints.</p>
                </div>
            </div>
        );
    }

    if (loading && !details) {
        return (
            <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-6">
                <LoadingState />
            </div>
        );
    }

    if (error && !details) {
        return (
            <div className="mx-auto max-w-5xl p-4 md:p-6">
                <Link href="/webhook-endpoints" className="inline-flex items-center gap-2 text-xs font-semibold text-[#176b60] hover:text-[#11584f]">
                    <span aria-hidden="true">←</span>
                    Back to webhook endpoints
                </Link>
                <div className="mt-6">
                    <NoticeBanner message={error} type="error" />
                </div>
                <button
                    type="button"
                    onClick={() => void loadData()}
                    className="mt-4 border border-[#d9ded8] bg-white px-3 py-2 text-xs font-semibold text-[#343b36] transition-colors hover:bg-[#f8f9f7]"
                >
                    Try again
                </button>
            </div>
        );
    }

    if (!endpoint || !stats || !history) return null;

    return (
        <div className="mx-auto max-w-[1320px] space-y-7 p-4 pb-12 md:p-6 lg:p-8">
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs">
                <Link href="/webhook-endpoints" className="text-[#818a83] transition-colors hover:text-[#176b60]">
                    Webhook endpoints
                </Link>
                <span className="text-[#c2c8c1]">/</span>
                <span className="max-w-[260px] truncate font-medium text-[#343b36]">
                    {endpoint.name || "Endpoint details"}
                </span>
            </nav>

            {notice && (
                <NoticeBanner message={notice} type="success" onDismiss={() => setNotice("")} />
            )}
            {error && (
                <NoticeBanner message={error} type="error" onDismiss={() => setError("")} />
            )}

            {signingSecret && (
                <section className="border border-amber-300 bg-amber-50 p-4 sm:p-5">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                            <div className="flex items-center gap-2">
                                <span className="flex h-6 w-6 items-center justify-center bg-amber-100 text-amber-800">
                                    !
                                </span>
                                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-amber-900">
                                    New signing secret
                                </p>
                            </div>
                            <p className="mt-2 text-xs leading-5 text-amber-900">
                                Copy this secret now and update your receiving server. It will not be shown again after you leave or refresh this page.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                setSigningSecret(null);
                                setShowSigningSecret(false);
                            }}
                            className="shrink-0 text-xs font-semibold text-amber-900 underline underline-offset-2"
                        >
                            Dismiss
                        </button>
                    </div>

                    <div className="mt-4 flex flex-col gap-3 border border-amber-200 bg-white p-3 sm:flex-row sm:items-center">
                        <code className="min-w-0 flex-1 break-all font-mono text-xs leading-6 text-[#343b36]">
                            {showSigningSecret ? signingSecret : "•".repeat(48)}
                        </code>
                        <div className="flex shrink-0 items-center gap-4">
                            <button
                                type="button"
                                onClick={() => setShowSigningSecret((value) => !value)}
                                className="text-xs font-semibold text-[#535d57] hover:text-[#191d1b]"
                            >
                                {showSigningSecret ? "Hide" : "Reveal"}
                            </button>
                            <CopyButton
                                value={signingSecret}
                                label="Copy secret"
                                successLabel="Copied"
                                onError={() => setError("Unable to copy signing secret.")}
                            />
                        </div>
                    </div>

                    <p className="mt-3 text-[11px] leading-5 text-amber-900">
                        The previous signing secret is now invalid. Update your webhook verification configuration immediately.
                    </p>
                </section>
            )}

            <header className="border-b border-[#e5e8e3] pb-6">
                <div className="flex flex-col justify-between gap-5 xl:flex-row xl:items-start">
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-3">
                            <h1 className="text-xl font-semibold tracking-tight text-[#191d1b] md:text-2xl">
                                {endpoint.name || "Unnamed endpoint"}
                            </h1>
                            <StatusPill status={endpoint.isActive ? "active" : "inactive"} />
                        </div>
                        <p className="mt-2 break-all font-mono text-xs leading-6 text-[#737d76]">{endpoint.url}</p>
                        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#929a94]">
                            <span>Created {formatDateTime(endpoint.createdAt)}</span>
                            <span className="hidden text-[#c2c8c1] sm:inline">/</span>
                            <span className="font-mono">ID: {endpoint.id}</span>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={() => void copyToClipboard(endpoint.url, "Endpoint URL")}
                            disabled={actionLoading || rotatingSecret}
                            className="inline-flex items-center gap-2 border border-[#d9ded8] bg-white px-3 py-2 text-xs font-semibold text-[#343b36] transition-colors hover:bg-[#f5f7f4] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            Copy URL
                        </button>
                        <button
                            type="button"
                            onClick={() => void toggleEndpoint()}
                            disabled={actionLoading || rotatingSecret}
                            className="border border-[#d9ded8] bg-white px-3 py-2 text-xs font-semibold text-[#343b36] transition-colors hover:bg-[#f5f7f4] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {actionLoading ? "Working..." : endpoint.isActive ? "Deactivate" : "Activate"}
                        </button>
                        <button
                            type="button"
                            onClick={() => void deleteEndpoint()}
                            disabled={actionLoading || rotatingSecret}
                            className="border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            Delete endpoint
                        </button>
                    </div>
                </div>
            </header>

            <section className="space-y-3">
                <SectionHeading
                    eyebrow="Performance"
                    title="Delivery overview"
                    description="A summary of delivery activity recorded for this endpoint."
                    action={
                        <button
                            type="button"
                            onClick={() => void loadData()}
                            disabled={loading}
                            className="inline-flex items-center gap-2 text-xs font-semibold text-[#176b60] transition-colors hover:text-[#11584f] disabled:opacity-50"
                        >
                            <svg viewBox="0 0 16 16" fill="none" className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true">
                                <path d="M13 5.5A5.5 5.5 0 1 0 13.3 9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                                <path d="M10.5 2.8h3v3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                            {loading ? "Refreshing..." : "Refresh data"}
                        </button>
                    }
                />

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                    <StatCard label="Total deliveries" value={endpoint._count.deliveries} detail="Recorded requests" />
                    <StatCard label="Delivered" value={stats.delivered} tone="success" detail="Successful responses" />
                    <StatCard label="Pending" value={stats.pending} tone="warning" detail="Awaiting delivery" />
                    <StatCard label="Retrying" value={stats.retrying} tone="warning" detail="Scheduled for retry" />
                    <StatCard label="Failed" value={stats.failed} tone="danger" detail="Unsuccessful deliveries" />
                </div>
            </section>

            <section className="border border-[#e5e8e3] bg-white">
                <div className="flex items-center justify-between border-b border-[#e5e8e3] px-4 py-3.5">
                    <div>
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.15em] text-[#176b60]">Configuration</p>
                        <h2 className="mt-1 text-sm font-semibold text-[#252c27]">Endpoint settings</h2>
                    </div>
                    <span className="text-[10px] text-[#929a94]">General information</span>
                </div>

                <div className="divide-y divide-[#edf0eb]">
                    <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#929a94]">Destination URL</p>
                            <p className="mt-1.5 break-all font-mono text-xs leading-5 text-[#343b36]">{endpoint.url}</p>
                        </div>
                        <CopyButton value={endpoint.url} label="Copy URL" onError={() => setError("Unable to copy to clipboard.")} />
                    </div>

                    <div className="px-4 py-4">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#929a94]">Subscribed events</p>
                        {endpoint.events.length === 0 ? (
                            <div className="mt-2 inline-flex items-center gap-2 border border-[#dce8e3] bg-[#f2f7f4] px-2.5 py-1.5">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#176b60]" />
                                <span className="text-xs font-medium text-[#176b60]">All events</span>
                            </div>
                        ) : (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                                {endpoint.events.map((event) => (
                                    <span key={event} className="border border-[#e5e8e3] bg-[#f8f9f7] px-2 py-1 font-mono text-[11px] text-[#535d57]">
                                        {event}
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="grid gap-5 px-4 py-4 sm:grid-cols-2">
                        <DetailItem label="Endpoint status">
                            <StatusPill status={endpoint.isActive ? "active" : "inactive"} />
                        </DetailItem>
                        <DetailItem label="Last updated">{formatDateTime(endpoint.updatedAt)}</DetailItem>
                    </div>

                    {/* Signing secret management */}
                    <div className="flex flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#929a94]">
                                Signing secret
                            </p>
                            <p className="mt-1.5 text-xs leading-5 text-[#737d76]">
                                Used to verify that outgoing webhook requests genuinely originate from PayBridge.
                                The current secret cannot be retrieved.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => void rotateSigningSecret()}
                            disabled={rotatingSecret || actionLoading}
                            className="inline-flex shrink-0 items-center justify-center gap-2 border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {rotatingSecret ? (
                                <>
                                    <svg viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5 animate-spin" aria-hidden="true">
                                        <path d="M13 5.5A5.5 5.5 0 1 0 13.3 9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                                    </svg>
                                    Regenerating...
                                </>
                            ) : (
                                "Regenerate secret"
                            )}
                        </button>
                    </div>
                </div>
            </section>

            <section className="border border-[#e5e8e3] bg-white">
                <div className="flex flex-col justify-between gap-3 border-b border-[#e5e8e3] px-4 py-4 sm:flex-row sm:items-center">
                    <div>
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.15em] text-[#176b60]">Activity</p>
                        <h2 className="mt-1 text-sm font-semibold text-[#252c27]">Delivery history</h2>
                        <p className="mt-1 text-xs text-[#818a83]">Outgoing webhook requests sent to this endpoint.</p>
                    </div>
                    <span className="border border-[#e5e8e3] bg-[#f8f9f7] px-2.5 py-1.5 font-mono text-[11px] tabular-nums text-[#626d65]">
                        {history.pagination.total.toLocaleString()} records
                    </span>
                </div>

                {history.deliveries.length === 0 ? (
                    <div className="px-4 py-16 text-center">
                        <div className="mx-auto flex h-10 w-10 items-center justify-center border border-[#e5e8e3] bg-[#f8f9f7] text-[#818a83]">
                            <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
                                <path d="M4 7.5h16M4 12h16M4 16.5h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                            </svg>
                        </div>
                        <h3 className="mt-4 text-sm font-semibold text-[#343b36]">No deliveries yet</h3>
                        <p className="mx-auto mt-1.5 max-w-sm text-xs leading-5 text-[#929a94]">
                            Delivery records will appear here when matching events are received and processed.
                        </p>
                    </div>
                ) : (
                    <>
                        <div className="hidden grid-cols-[minmax(0,1.5fr)_130px_100px_90px_20px] gap-3 border-b border-[#edf0eb] bg-[#f8f9f7] px-4 py-2.5 md:grid">
                            <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#929a94]">Event</span>
                            <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#929a94]">Status</span>
                            <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#929a94]">Response</span>
                            <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#929a94]">Attempts</span>
                            <span />
                        </div>

                        <div className="divide-y divide-[#edf0eb]">
                            {history.deliveries.map((delivery) => (
                                <DeliveryRow
                                    key={delivery.id}
                                    delivery={delivery}
                                    expanded={expandedDelivery === delivery.id}
                                    onToggle={() => toggleDelivery(delivery.id)}
                                    onCopyError={() => setError("Unable to copy payload.")}
                                />
                            ))}
                        </div>

                        <div className="flex flex-col gap-3 border-t border-[#e5e8e3] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                            <p className="text-xs text-[#818a83]">
                                Page <span className="font-mono font-semibold text-[#343b36]">{history.pagination.page}</span> of{" "}
                                <span className="font-mono font-semibold text-[#343b36]">{Math.max(history.pagination.totalPages, 1)}</span>
                            </p>
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    disabled={!history.pagination.hasPreviousPage || loading}
                                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                                    className="border border-[#d9ded8] bg-white px-3 py-2 text-xs font-semibold text-[#535d57] transition-colors hover:bg-[#f5f7f4] disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                    Previous
                                </button>
                                <button
                                    type="button"
                                    disabled={!history.pagination.hasNextPage || loading}
                                    onClick={() => setPage((current) => current + 1)}
                                    className="border border-[#d9ded8] bg-white px-3 py-2 text-xs font-semibold text-[#535d57] transition-colors hover:bg-[#f5f7f4] disabled:cursor-not-allowed disabled:opacity-40"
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
