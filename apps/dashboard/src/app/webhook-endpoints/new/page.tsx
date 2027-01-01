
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

function CheckIcon() {
    return (
        <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-5 w-5">
            <path
                d="m4.5 10.5 3.7 3.7 7.3-8"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    );
}

function ShieldIcon() {
    return (
        <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-4 w-4">
            <path
                d="M10 2.8 16 5v4.6c0 3.6-2.4 6.1-6 7.6-3.6-1.5-6-4-6-7.6V5l6-2.2Z"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinejoin="round"
            />
            <path
                d="m7.5 9.8 1.7 1.7 3.4-3.6"
                stroke="currentColor"
                strokeWidth="1.4"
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
            <span className="mt-px text-[11px] font-semibold" aria-hidden="true">
                {success ? "✓" : "!"}
            </span>
            <p className="text-[11px] leading-5">{notice.message}</p>
        </div>
    );
}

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
            className="inline-flex h-9 shrink-0 items-center justify-center gap-2 border border-[#dce3db] bg-white px-3 text-[10px] font-semibold text-[#465149] transition-colors hover:border-[#bdc9be] hover:bg-[#f5f8f5]"
        >
            {copied ? (
                <>
                    <span className="text-[#43866a]">✓</span>
                    Copied
                </>
            ) : (
                label
            )}
        </button>
    );
}

function PageHeading({
    eyebrow,
    title,
    description,
}: {
    eyebrow: string;
    title: string;
    description: string;
}) {
    return (
        <header className="border-b border-[#e2e7e0] pb-6">
            <div className="mb-3 flex items-center gap-2 text-[9px] font-semibold uppercase tracking-[0.15em] text-[#929b93]">
                <Link
                    href="/webhook-endpoints"
                    className="transition-colors hover:text-[#176b60]"
                >
                    Webhook infrastructure
                </Link>
                <span className="text-[#c5ccc5]">/</span>
                <span className="text-[#536057]">{eyebrow}</span>
            </div>

            <h1 className="text-[27px] font-semibold tracking-[-0.055em] text-[#202922] sm:text-[30px]">
                {title}
            </h1>

            <p className="mt-2 max-w-xl text-[11px] leading-6 text-[#78847a]">
                {description}
            </p>
        </header>
    );
}

function SectionHeading({
    number,
    title,
    description,
}: {
    number: string;
    title: string;
    description: string;
}) {
    return (
        <div className="mb-5 flex items-start gap-3">
            <span className="mt-0.5 font-mono text-[10px] tracking-wide text-[#176b60]">
                {number}
            </span>
            <div className="min-w-0">
                <h2 className="text-[13px] font-semibold tracking-[-0.015em] text-[#303c33]">
                    {title}
                </h2>
                <p className="mt-1 text-[10px] leading-5 text-[#89948b]">
                    {description}
                </p>
            </div>
        </div>
    );
}

function FieldLabel({
    htmlFor,
    children,
    optional = false,
}: {
    htmlFor: string;
    children: React.ReactNode;
    optional?: boolean;
}) {
    return (
        <label
            htmlFor={htmlFor}
            className="mb-2 block text-[10px] font-semibold text-[#465149]"
        >
            {children}
            {optional && (
                <span className="ml-1.5 font-normal text-[#9aa39b]">
                    Optional
                </span>
            )}
        </label>
    );
}

function NoProjectState() {
    return (
        <main className="mx-auto w-full max-w-[1100px] space-y-8 pb-12">
            <PageHeading
                eyebrow="New endpoint"
                title="Add webhook endpoint"
                description="Configure a destination for your normalized payment events."
            />

            <div className="border border-dashed border-[#d6dfd5] bg-white px-6 py-16 text-center">
                <p className="text-[13px] font-semibold text-[#354139]">
                    No project selected
                </p>
                <p className="mx-auto mt-2 max-w-sm text-[11px] leading-6 text-[#879189]">
                    Select a project from the sidebar before creating a webhook
                    destination.
                </p>
            </div>
        </main>
    );
}

function SigningSecretSuccess({
    notice,
    signingSecret,
}: {
    notice: Notice | null;
    signingSecret: string;
}) {
    return (
        <main className="mx-auto w-full max-w-[1000px] space-y-7 pb-12">
            <PageHeading
                eyebrow="Creation complete"
                title="Endpoint created"
                description="Your destination has been registered. Complete the credential setup below before sending it live."
            />

            {notice && <NoticeBanner notice={notice} />}

            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_270px]">
                <section className="min-w-0 border border-[#dce5dc] bg-white">
                    <div className="flex items-center gap-3 border-b border-[#e8ede7] px-5 py-4 sm:px-6">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center border border-[#d5e5d8] bg-[#f1f7f2] text-[#43866a]">
                            <CheckIcon />
                        </span>
                        <div>
                            <p className="text-[12px] font-semibold text-[#344039]">
                                Endpoint successfully registered
                            </p>
                            <p className="mt-1 text-[10px] text-[#89948b]">
                                Your signing credential has been generated.
                            </p>
                        </div>
                        <span className="ml-auto hidden font-mono text-[9px] text-[#43866a] sm:block">
                            CREATED
                        </span>
                    </div>

                    <div className="p-5 sm:p-6">
                        <div>
                            <p className="text-[9px] font-semibold uppercase tracking-[0.13em] text-[#176b60]">
                                Required next step
                            </p>
                            <h2 className="mt-2 text-[17px] font-semibold tracking-[-0.035em] text-[#27332b]">
                                Save your signing secret
                            </h2>
                            <p className="mt-2 max-w-xl text-[11px] leading-6 text-[#7d897f]">
                                This is the credential your server will use to verify
                                webhook signatures. It will not be displayed again after
                                you leave this page.
                            </p>
                        </div>

                        <div className="mt-6 border border-[#dce5dc] bg-[#f7f9f6]">
                            <div className="flex items-center justify-between gap-3 border-b border-[#e4eae2] px-3 py-2.5 sm:px-4">
                                <div className="flex items-center gap-2">
                                    <span className="h-1.5 w-1.5 rounded-full bg-[#43866a]" />
                                    <span className="text-[9px] font-semibold uppercase tracking-[0.12em] text-[#69776d]">
                                        Endpoint signing secret
                                    </span>
                                </div>
                                <span className="font-mono text-[9px] text-[#9aa39b]">
                                    PRIVATE CREDENTIAL
                                </span>
                            </div>

                            <div className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:p-4">
                                <code className="min-w-0 flex-1 break-all font-mono text-[11px] leading-6 text-[#344b3c]">
                                    {signingSecret}
                                </code>
                                <CopyButton
                                    value={signingSecret}
                                    label="Copy secret"
                                />
                            </div>
                        </div>

                        <div className="mt-5 flex items-start gap-3 border border-[#eadfc7] bg-[#fbf8f1] p-3.5">
                            <span className="mt-0.5 shrink-0 text-[#a17e43]">
                                <ShieldIcon />
                            </span>
                            <div>
                                <p className="text-[10px] font-semibold text-[#80683e]">
                                    Keep this credential private
                                </p>
                                <p className="mt-1 text-[10px] leading-5 text-[#8c7958]">
                                    Never place this secret in frontend code, public
                                    repositories, or client-side environment variables.
                                    Store it in your server's secret manager or
                                    environment configuration.
                                </p>
                            </div>
                        </div>

                        <div className="mt-6 flex flex-col-reverse gap-3 border-t border-[#e9ede8] pt-5 sm:flex-row sm:items-center sm:justify-between">
                            <p className="text-[10px] leading-5 text-[#929b93]">
                                Make sure you've securely stored the credential.
                            </p>
                            <Link
                                href="/webhook-endpoints"
                                className="inline-flex h-9 items-center justify-center gap-2 bg-[#176b60] px-4 text-[10px] font-semibold text-white transition-colors hover:bg-[#11584f]"
                            >
                                View endpoints
                                <span aria-hidden="true">→</span>
                            </Link>
                        </div>
                    </div>
                </section>

                <aside className="flex flex-col border border-[#e1e7df] bg-[#f8faf7] p-5">
                    <div className="flex h-9 w-9 items-center justify-center border border-[#dce5dc] bg-white text-[#607466]">
                        <ShieldIcon />
                    </div>

                    <p className="mt-5 text-[9px] font-semibold uppercase tracking-[0.13em] text-[#89948b]">
                        Security checklist
                    </p>

                    <h3 className="mt-1 text-[13px] font-semibold text-[#354139]">
                        Before you continue
                    </h3>

                    <ul className="mt-4 space-y-4">
                        {[
                            "Copy the signing secret.",
                            "Store it securely on your backend.",
                            "Use it to verify incoming webhook signatures.",
                        ].map((item, index) => (
                            <li key={item} className="flex items-start gap-2.5">
                                <span className="flex h-4 w-4 shrink-0 items-center justify-center border border-[#d6e3d7] bg-white font-mono text-[9px] text-[#607466]">
                                    {index + 1}
                                </span>
                                <span className="text-[10px] leading-5 text-[#69766c]">
                                    {item}
                                </span>
                            </li>
                        ))}
                    </ul>

                    <div className="mt-auto border-t border-[#e2e9e1] pt-5">
                        <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-[#929b93]">
                            Important
                        </p>
                        <p className="mt-2 text-[10px] leading-5 text-[#89948b]">
                            If you lose this secret, you cannot retrieve it from this
                            screen after leaving. Keep a secure copy.
                        </p>
                    </div>
                </aside>
            </div>
        </main>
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
        return <NoProjectState />;
    }

    if (signingSecret) {
        return (
            <SigningSecretSuccess
                notice={notice}
                signingSecret={signingSecret}
            />
        );
    }

    return (
        <main className="mx-auto w-full max-w-[1100px] space-y-7 pb-12">
            <PageHeading
                eyebrow="New endpoint"
                title="Add webhook endpoint"
                description="Connect your application to PayBridge. Configure a destination and choose which payment events it should receive."
            />

            {notice && <NoticeBanner notice={notice} />}

            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
                <form
                    onSubmit={handleSubmit}
                    className="min-w-0 border border-[#dfe6de] bg-white"
                >
                    <div className="flex items-center justify-between border-b border-[#e9ede8] px-5 py-4 sm:px-6">
                        <div>
                            <h2 className="text-[12px] font-semibold text-[#344039]">
                                Endpoint configuration
                            </h2>
                            <p className="mt-1 text-[10px] text-[#929b93]">
                                Define your webhook destination and subscriptions.
                            </p>
                        </div>
                        <span className="hidden font-mono text-[9px] text-[#a0a8a0] sm:block">
                            CONFIG / 01
                        </span>
                    </div>

                    <div className="space-y-7 p-5 sm:p-6">
                        <section>
                            <SectionHeading
                                number="01"
                                title="Endpoint identity"
                                description="Give the destination a recognisable name and specify where PayBridge should send requests."
                            />

                            <div className="space-y-5">
                                <div>
                                    <FieldLabel htmlFor="endpoint-name" optional>
                                        Endpoint name
                                    </FieldLabel>
                                    <input
                                        id="endpoint-name"
                                        type="text"
                                        value={name}
                                        onChange={(event) =>
                                            setName(event.target.value)
                                        }
                                        maxLength={100}
                                        placeholder="Production application"
                                        autoComplete="off"
                                        className="h-10 w-full border border-[#dce3db] bg-white px-3 text-[11px] text-[#29352d] outline-none transition-colors placeholder:text-[#a0a8a1] focus:border-[#83a69a] focus:ring-2 focus:ring-[#176b60]/10"
                                    />
                                    <p className="mt-1.5 text-[9px] text-[#9aa39b]">
                                        A label to help identify this destination.
                                    </p>
                                </div>

                                <div>
                                    <FieldLabel htmlFor="endpoint-url">
                                        Destination URL
                                    </FieldLabel>
                                    <div className="flex min-w-0 items-center border border-[#dce3db] bg-white transition-colors focus-within:border-[#83a69a] focus-within:ring-2 focus-within:ring-[#176b60]/10">
                                        <span className="hidden h-10 shrink-0 items-center border-r border-[#e9ede8] bg-[#f8faf7] px-3 font-mono text-[9px] text-[#8a968c] sm:flex">
                                            POST
                                        </span>
                                        <input
                                            id="endpoint-url"
                                            type="url"
                                            required
                                            value={url}
                                            onChange={(event) =>
                                                setUrl(event.target.value)
                                            }
                                            placeholder="https://api.example.com/webhooks/paybridge"
                                            autoComplete="url"
                                            className="h-10 min-w-0 flex-1 border-0 bg-transparent px-3 font-mono text-[10px] text-[#29352d] outline-none placeholder:font-sans placeholder:text-[#a0a8a1] focus:ring-0"
                                        />
                                    </div>
                                    <div className="mt-2 flex items-start gap-2">
                                        <span className="mt-px text-[#43866a]">
                                            <ShieldIcon />
                                        </span>
                                        <p className="text-[9px] leading-5 text-[#89948b]">
                                            Use HTTPS in production. Your server should
                                            accept POST requests and return a successful
                                            2xx response.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </section>

                        <section className="border-t border-[#e9ede8] pt-6">
                            <SectionHeading
                                number="02"
                                title="Event subscriptions"
                                description="Control which normalized PayBridge events are delivered to this destination."
                            />

                            <div>
                                <FieldLabel htmlFor="endpoint-events">
                                    Event names
                                </FieldLabel>

                                <textarea
                                    id="endpoint-events"
                                    value={eventsInput}
                                    onChange={(event) =>
                                        setEventsInput(event.target.value)
                                    }
                                    rows={3}
                                    placeholder="payment.succeeded, payment.failed"
                                    spellCheck={false}
                                    className="w-full resize-y border border-[#dce3db] bg-white px-3 py-3 font-mono text-[10px] leading-6 text-[#29352d] outline-none transition-colors placeholder:font-sans placeholder:text-[#a0a8a1] focus:border-[#83a69a] focus:ring-2 focus:ring-[#176b60]/10"
                                />

                                <div className="mt-3 flex items-start gap-2 border border-[#e6ebe4] bg-[#f8faf7] px-3 py-2.5">
                                    <span className="mt-px font-mono text-[10px] text-[#176b60]">
                                        i
                                    </span>
                                    <p className="text-[9px] leading-5 text-[#7d897f]">
                                        Separate event names with commas. Leave empty
                                        to subscribe to all event types. Use the exact
                                        normalized event names emitted by PayBridge.
                                    </p>
                                </div>
                            </div>
                        </section>
                    </div>

                    <div className="flex flex-col-reverse gap-3 border-t border-[#e9ede8] bg-[#fafbf9] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                        <Link
                            href="/webhook-endpoints"
                            className="inline-flex h-9 items-center justify-center gap-2 border border-[#dce3db] bg-white px-4 text-[10px] font-semibold text-[#59645c] transition-colors hover:bg-[#f4f7f3]"
                        >
                            <ArrowLeftIcon />
                            Cancel
                        </Link>

                        <button
                            type="submit"
                            disabled={saving || !url.trim()}
                            className="inline-flex h-9 items-center justify-center gap-2 bg-[#176b60] px-5 text-[10px] font-semibold text-white transition-colors hover:bg-[#11584f] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {saving ? (
                                <>
                                    <span className="h-3 w-3 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                                    Creating endpoint…
                                </>
                            ) : (
                                <>
                                    <PlusIcon />
                                    Create endpoint
                                </>
                            )}
                        </button>
                    </div>
                </form>

                <aside className="space-y-3">
                    <div className="border border-[#e0e6df] bg-[#f8faf7] p-4 sm:p-5">
                        <p className="text-[9px] font-semibold uppercase tracking-[0.13em] text-[#176b60]">
                            How it works
                        </p>
                        <h3 className="mt-2 text-[13px] font-semibold tracking-[-0.02em] text-[#344039]">
                            Event delivery flow
                        </h3>

                        <div className="mt-5 space-y-0">
                            {[
                                {
                                    number: "01",
                                    title: "Payment event",
                                    description: "A provider event is received by PayBridge.",
                                },
                                {
                                    number: "02",
                                    title: "Event normalization",
                                    description: "PayBridge converts it into its internal event format.",
                                },
                                {
                                    number: "03",
                                    title: "Endpoint delivery",
                                    description: "Your configured destination receives the event.",
                                },
                            ].map((step, index) => (
                                <div
                                    key={step.number}
                                    className="relative flex gap-3 pb-5 last:pb-0"
                                >
                                    {index !== 2 && (
                                        <span className="absolute left-[11px] top-6 h-[calc(100%-20px)] w-px bg-[#dce5dc]" />
                                    )}
                                    <span className="relative z-10 flex h-6 w-6 shrink-0 items-center justify-center border border-[#dce5dc] bg-white font-mono text-[8px] text-[#647568]">
                                        {step.number}
                                    </span>
                                    <div className="min-w-0 pt-0.5">
                                        <p className="text-[10px] font-semibold text-[#465149]">
                                            {step.title}
                                        </p>
                                        <p className="mt-1 text-[9px] leading-5 text-[#89948b]">
                                            {step.description}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="border border-[#e0e6df] bg-white p-4 sm:p-5">
                        <div className="flex items-center gap-2 text-[#607466]">
                            <ShieldIcon />
                            <p className="text-[10px] font-semibold text-[#465149]">
                                Signed requests
                            </p>
                        </div>
                        <p className="mt-3 text-[10px] leading-6 text-[#89948b]">
                            Every endpoint receives a signing secret when created.
                            Your backend should verify the signature against the
                            exact raw request body before trusting an event.
                        </p>
                        <div className="mt-3 border-t border-[#edf0eb] pt-3">
                            <Link
                                href="/webhook-endpoints"
                                className="text-[9px] font-semibold text-[#176b60] hover:text-[#11584f]"
                            >
                                Manage existing endpoints →
                            </Link>
                        </div>
                    </div>
                </aside>
            </div>
        </main>
    );
}
