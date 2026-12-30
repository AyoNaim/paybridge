"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiClient } from "@/lib/api-client";
import { useProject } from "@/lib/project-context";

type Notice = {
    type: "success" | "error";
    message: string;
};

function CopyButton({
    value,
    label = "Copy",
}: {
    value: string;
    label?: string;
}) {
    const [copied, setCopied] = useState(false);

    async function copy() {
        try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
        } catch {
            setCopied(false);
        }
    }

    return (
        <button
            type="button"
            onClick={() => void copy()}
            className="inline-flex h-8 shrink-0 items-center justify-center border border-[#dce2db] bg-white px-3 text-[10px] font-semibold text-[#465149] transition-colors hover:bg-[#f1f5f0]"
        >
            {copied ? "Copied" : label}
        </button>
    );
}

function NoticeBanner({ notice }: { notice: Notice }) {
    const success = notice.type === "success";

    return (
        <div
            role={success ? "status" : "alert"}
            className={`border-l-2 px-4 py-3 text-[11px] leading-5 ${success
                    ? "border-[#43866a] bg-[#f3f7f3] text-[#3c694e]"
                    : "border-[#bd6257] bg-[#fbf4f2] text-[#91483f]"
                }`}
        >
            {notice.message}
        </div>
    );
}

export default function NewWebhookEndpointPage() {
    const router = useRouter();
    const { activeProjectId } = useProject();

    const [name, setName] = useState("");
    const [url, setUrl] = useState("");
    const [eventsInput, setEventsInput] = useState("");
    const [saving, setSaving] = useState(false);
    const [notice, setNotice] = useState<Notice | null>(null);
    const [signingSecret, setSigningSecret] = useState<string | null>(null);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (!activeProjectId || saving) return;

        setNotice(null);

        const events = eventsInput
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean);

        setSaving(true);

        try {
            const result = await apiClient.createWebhookEndpoint(
                activeProjectId,
                {
                    ...(name.trim() ? { name: name.trim() } : {}),
                    url: url.trim(),
                    events,
                },
            );

            setSigningSecret(result.signingSecret);

            setNotice({
                type: "success",
                message: "Your webhook endpoint has been created.",
            });
        } catch (err) {
            setNotice({
                type: "error",
                message:
                    err instanceof Error
                        ? err.message
                        : "Unable to create webhook endpoint.",
            });
        } finally {
            setSaving(false);
        }
    }

    if (!activeProjectId) {
        return (
            <main className="mx-auto w-full max-w-[1280px] space-y-7 pb-10">
                <header className="border-b border-[#e5e8e3] pb-5">
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.13em] text-[#89928b]">
                        Monitoring / Outgoing webhooks
                    </p>
                    <h1 className="text-[25px] font-semibold tracking-[-0.045em] text-[#1c2420]">
                        Add endpoint
                    </h1>
                </header>

                <div className="border border-dashed border-[#d6dfd5] bg-white px-6 py-14 text-center">
                    <h2 className="text-[13px] font-semibold text-[#354139]">
                        No project selected
                    </h2>
                    <p className="mt-2 text-[11px] text-[#879189]">
                        Select a project before creating an endpoint.
                    </p>
                </div>
            </main>
        );
    }

    if (signingSecret) {
        return (
            <main className="mx-auto w-full max-w-[900px] space-y-7 pb-10">
                <header className="border-b border-[#e5e8e3] pb-5">
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.13em] text-[#89928b]">
                        Monitoring / Outgoing webhooks / New endpoint
                    </p>
                    <h1 className="text-[25px] font-semibold tracking-[-0.045em] text-[#1c2420]">
                        Endpoint created
                    </h1>
                    <p className="mt-1.5 text-[12px] text-[#727d75]">
                        Your endpoint is ready to receive PayBridge events.
                    </p>
                </header>

                {notice && <NoticeBanner notice={notice} />}

                <section className="border border-[#dfe5de] bg-white p-5 sm:p-6">
                    <div className="flex items-start gap-3">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center border border-[#c9ddce] bg-[#f3f7f3] text-[13px] text-[#43866a]">
                            ✓
                        </span>
                        <div>
                            <h2 className="text-[13px] font-semibold text-[#344039]">
                                Save your signing secret
                            </h2>
                            <p className="mt-1 text-[11px] leading-5 text-[#818b83]">
                                This secret will not be displayed again. Store it securely in
                                your server's environment variables. You will need it to
                                verify incoming PayBridge webhook requests.
                            </p>
                        </div>
                    </div>

                    <div className="mt-5 border border-[#e2e7e0] bg-[#f7f9f6] p-3">
                        <p className="mb-2 text-[9px] font-semibold uppercase tracking-[0.1em] text-[#89948b]">
                            Signing secret
                        </p>

                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                            <code className="min-w-0 flex-1 break-all font-mono text-[11px] leading-6 text-[#344b3c]">
                                {signingSecret}
                            </code>
                            <CopyButton value={signingSecret} label="Copy secret" />
                        </div>
                    </div>

                    <div className="mt-4 border-l-2 border-[#c49a55] bg-[#fbf8f1] px-3 py-3">
                        <p className="text-[10px] font-semibold text-[#866b3f]">
                            Important
                        </p>
                        <p className="mt-1 text-[10px] leading-5 text-[#8c7958]">
                            Do not put this secret in frontend code, public repositories,
                            or client-side environment variables. If you lose it, you will
                            need a secure secret-rotation mechanism before you can replace
                            it.
                        </p>
                    </div>

                    <div className="mt-5 flex flex-wrap gap-2 border-t border-[#edf0ec] pt-4">
                        <Link
                            href="/webhook-endpoints"
                            className="inline-flex h-9 items-center bg-[#176b60] px-4 text-[10px] font-semibold text-white hover:bg-[#11584f]"
                        >
                            Back to endpoints
                        </Link>
                    </div>
                </section>
            </main>
        );
    }

    return (
        <main className="mx-auto w-full max-w-[900px] space-y-7 pb-10">
            <header className="border-b border-[#e5e8e3] pb-5">
                <div className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.13em] text-[#89928b]">
                    <Link
                        href="/webhook-endpoints"
                        className="transition-colors hover:text-[#176b60]"
                    >
                        Outgoing webhooks
                    </Link>
                    <span className="text-[#c3c9c3]">/</span>
                    <span className="text-[#53615a]">New endpoint</span>
                </div>

                <h1 className="text-[25px] font-semibold tracking-[-0.045em] text-[#1c2420]">
                    Add webhook endpoint
                </h1>

                <p className="mt-1.5 max-w-xl text-[12px] leading-5 text-[#727d75]">
                    Configure a destination where PayBridge will deliver normalized
                    payment events.
                </p>
            </header>

            {notice && <NoticeBanner notice={notice} />}

            <form
                onSubmit={handleSubmit}
                className="border border-[#dfe5de] bg-white"
            >
                <div className="space-y-6 p-5 sm:p-6">
                    <section>
                        <div className="mb-4">
                            <span className="font-mono text-[10px] text-[#9aa39b]">
                                01
                            </span>
                            <h2 className="mt-1 text-[13px] font-semibold text-[#344039]">
                                Endpoint details
                            </h2>
                            <p className="mt-1 text-[11px] text-[#818b83]">
                                Give your destination a name and provide its HTTPS URL.
                            </p>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label
                                    htmlFor="endpoint-name"
                                    className="mb-2 block text-[11px] font-semibold text-[#465149]"
                                >
                                    Endpoint name{" "}
                                    <span className="font-normal text-[#9aa39b]">
                                        (optional)
                                    </span>
                                </label>

                                <input
                                    id="endpoint-name"
                                    type="text"
                                    value={name}
                                    onChange={(event) => setName(event.target.value)}
                                    maxLength={100}
                                    placeholder="Production application"
                                    className="h-10 w-full border border-[#dce2db] bg-white px-3 text-[11px] text-[#29352d] outline-none transition-colors placeholder:text-[#a0a8a1] focus:border-[#83a69a] focus:ring-2 focus:ring-[#176b60]/10"
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="endpoint-url"
                                    className="mb-2 block text-[11px] font-semibold text-[#465149]"
                                >
                                    Destination URL
                                </label>

                                <input
                                    id="endpoint-url"
                                    type="url"
                                    required
                                    value={url}
                                    onChange={(event) => setUrl(event.target.value)}
                                    placeholder="https://api.example.com/webhooks/paybridge"
                                    className="h-10 w-full border border-[#dce2db] bg-white px-3 font-mono text-[11px] text-[#29352d] outline-none transition-colors placeholder:font-sans placeholder:text-[#a0a8a1] focus:border-[#83a69a] focus:ring-2 focus:ring-[#176b60]/10"
                                />

                                <p className="mt-2 text-[10px] leading-5 text-[#89948b]">
                                    Use an HTTPS URL in production. Your server must accept
                                    POST requests and return a successful 2xx response.
                                </p>
                            </div>
                        </div>
                    </section>

                    <section className="border-t border-[#e9ede8] pt-5">
                        <div className="mb-4">
                            <span className="font-mono text-[10px] text-[#9aa39b]">
                                02
                            </span>
                            <h2 className="mt-1 text-[13px] font-semibold text-[#344039]">
                                Event subscriptions
                            </h2>
                            <p className="mt-1 text-[11px] leading-5 text-[#818b83]">
                                Choose which normalized events should be delivered to this
                                endpoint.
                            </p>
                        </div>

                        <label
                            htmlFor="endpoint-events"
                            className="mb-2 block text-[11px] font-semibold text-[#465149]"
                        >
                            Event names
                        </label>

                        <textarea
                            id="endpoint-events"
                            value={eventsInput}
                            onChange={(event) => setEventsInput(event.target.value)}
                            rows={3}
                            placeholder={"payment.succeeded, payment.failed"}
                            className="w-full resize-y border border-[#dce2db] bg-white px-3 py-2.5 font-mono text-[11px] leading-5 text-[#29352d] outline-none transition-colors placeholder:font-sans placeholder:text-[#a0a8a1] focus:border-[#83a69a] focus:ring-2 focus:ring-[#176b60]/10"
                        />

                        <p className="mt-2 text-[10px] leading-5 text-[#89948b]">
                            Separate event names with commas. Leave this field empty to
                            receive all event types. Use the exact normalized event names
                            emitted by your PayBridge SDK.
                        </p>
                    </section>
                </div>

                <div className="flex flex-col-reverse gap-3 border-t border-[#e9ede8] bg-[#fafbf9] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                    <Link
                        href="/webhook-endpoints"
                        className="inline-flex h-9 items-center justify-center border border-[#dce2db] bg-white px-4 text-[10px] font-semibold text-[#59645c] hover:bg-[#f4f7f3]"
                    >
                        Cancel
                    </Link>

                    <button
                        type="submit"
                        disabled={saving || !url.trim()}
                        className="inline-flex h-9 items-center justify-center gap-2 bg-[#176b60] px-4 text-[10px] font-semibold text-white transition-colors hover:bg-[#11584f] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {saving && (
                            <span className="h-3 w-3 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                        )}
                        {saving ? "Creating endpoint…" : "Create endpoint"}
                    </button>
                </div>
            </form>
        </main>
    );
}