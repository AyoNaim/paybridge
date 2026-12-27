
"use client";

import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import { apiClient } from "@/lib/api-client";
import { useProject } from "@/lib/project-context";
import { formatDateTime } from "@/lib/formatters";
import type { ProviderConfigRecord } from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";

type PaymentProvider = "paystack" | "flutterwave";

type ProviderCredentials = {
  secretKey: string;
  webhookSecretHash: string;
};

type CredentialVisibility = {
  secretKey: boolean;
  webhookSecretHash: boolean;
};

type Notice = {
  type: "success" | "error";
  message: string;
};

type ProviderDefinition = {
  id: PaymentProvider;
  name: string;
  description: string;
  secretLabel: string;
  webhookLabel: string;
  secretPlaceholder: string;
  webhookPlaceholder: string;
  secretHelp: string;
  webhookHelp: string;
};

const PROVIDERS: ProviderDefinition[] = [
  {
    id: "paystack",
    name: "Paystack",
    description: "Accept and process payments through Paystack.",
    secretLabel: "Secret key",
    webhookLabel: "Webhook secret",
    secretPlaceholder: "sk_test_...",
    webhookPlaceholder: "Enter your Paystack webhook secret",
    secretHelp:
      "Your Paystack API secret key, available in your dashboard's developer settings.",
    webhookHelp:
      "The secret used to verify incoming Paystack webhook signatures.",
  },
  {
    id: "flutterwave",
    name: "Flutterwave",
    description: "Accept and process payments through Flutterwave.",
    secretLabel: "Secret key",
    webhookLabel: "Webhook secret hash",
    secretPlaceholder: "FLWSECK_TEST-...",
    webhookPlaceholder: "Enter your Flutterwave secret hash",
    secretHelp:
      "Your Flutterwave API secret key, available in your developer dashboard.",
    webhookHelp:
      "The secret hash configured in your Flutterwave webhook settings.",
  },
];

function isAuthError(message: string) {
  const normalized = message.toLowerCase();

  return (
    normalized.includes("authentication") ||
    normalized.includes("unauthorized") ||
    normalized.includes("401")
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

function CopyIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      className="h-4 w-4"
      aria-hidden="true"
    >
      <rect
        x="7"
        y="6"
        width="9"
        height="11"
        rx="1.5"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M13 6V4.5A1.5 1.5 0 0 0 11.5 3h-7A1.5 1.5 0 0 0 3 4.5v9A1.5 1.5 0 0 0 4.5 15H7"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function EyeIcon({ visible }: { visible: boolean }) {
  return visible ? (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      className="h-4 w-4"
      aria-hidden="true"
    >
      <path
        d="M2.5 10s2.7-5 7.5-5 7.5 5 7.5 5-2.7 5-7.5 5-7.5-5-7.5-5Z"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <circle
        cx="10"
        cy="10"
        r="2"
        stroke="currentColor"
        strokeWidth="1.4"
      />
    </svg>
  ) : (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      className="h-4 w-4"
      aria-hidden="true"
    >
      <path
        d="m3 3 14 14M8.2 5.2A8 8 0 0 1 10 5c4.8 0 7.5 5 7.5 5a12 12 0 0 1-2.3 2.8M5.6 5.6C3.6 6.8 2.5 10 2.5 10s2.7 5 7.5 5c.7 0 1.3-.1 1.9-.3"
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

function SectionLabel({
  number,
  children,
}: {
  number: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex items-center gap-2.5">
      <span className="font-mono text-[10px] text-[#9aa39b]">{number}</span>
      <h3 className="text-[12px] font-semibold text-[#344039]">
        {children}
      </h3>
    </div>
  );
}

function CredentialInput({
  id,
  label,
  value,
  placeholder,
  help,
  visible,
  onChange,
  onToggleVisibility,
}: {
  id: string;
  label: string;
  value: string;
  placeholder: string;
  help: string;
  visible: boolean;
  onChange: (value: string) => void;
  onToggleVisibility: () => void;
}) {
  return (
    <div className="min-w-0">
      <label
        htmlFor={id}
        className="mb-2 block text-[11px] font-semibold text-[#465149]"
      >
        {label}
      </label>

      <div className="flex h-10 items-center border border-[#dce2db] bg-white transition-colors focus-within:border-[#83a69a] focus-within:ring-2 focus-within:ring-[#176b60]/10">
        <input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          autoCapitalize="none"
          className="h-full min-w-0 flex-1 bg-transparent px-3 font-mono text-[11px] text-[#29352d] outline-none placeholder:font-sans placeholder:text-[#a0a8a1]"
        />

        <button
          type="button"
          onClick={onToggleVisibility}
          aria-label={visible ? `Hide ${label}` : `Show ${label}`}
          className="mr-1 flex h-8 w-8 shrink-0 items-center justify-center text-[#89948b] transition-colors hover:bg-[#f2f5f1] hover:text-[#34443a]"
        >
          <EyeIcon visible={visible} />
        </button>
      </div>

      <p className="mt-2 text-[10px] leading-[1.6] text-[#89948b]">
        {help}
      </p>
    </div>
  );
}

function CredentialForm({
  provider,
  existing,
  saving,
  onSave,
}: {
  provider: PaymentProvider;
  existing?: ProviderConfigRecord;
  saving: boolean;
  onSave: (credentials: ProviderCredentials) => Promise<void>;
}) {
  const definition = PROVIDERS.find((item) => item.id === provider)!;

  const [secretKey, setSecretKey] = useState("");
  const [webhookSecretHash, setWebhookSecretHash] = useState("");
  const [visibility, setVisibility] = useState<CredentialVisibility>({
    secretKey: false,
    webhookSecretHash: false,
  });
  const [error, setError] = useState<string | null>(null);

  const hasSecretKey = Boolean(existing?.hasSecretKey);
  const hasWebhookSecret = Boolean(existing?.hasWebhookSecret);

  const canSubmit =
    secretKey.trim().length > 0 || webhookSecretHash.trim().length > 0;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!canSubmit || saving) return;

    setError(null);

    try {
      await onSave({
        secretKey: secretKey.trim(),
        webhookSecretHash: webhookSecretHash.trim(),
      });

      setSecretKey("");
      setWebhookSecretHash("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save credentials.",
      );
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid gap-x-5 gap-y-4 md:grid-cols-2">
        <CredentialInput
          id={`${provider}-secret-key`}
          label={definition.secretLabel}
          value={secretKey}
          placeholder={definition.secretPlaceholder}
          help={
            hasSecretKey
              ? "A key is already stored. Enter a new value only if you want to replace it."
              : definition.secretHelp
          }
          visible={visibility.secretKey}
          onChange={setSecretKey}
          onToggleVisibility={() =>
            setVisibility((previous) => ({
              ...previous,
              secretKey: !previous.secretKey,
            }))
          }
        />

        <CredentialInput
          id={`${provider}-webhook-secret`}
          label={definition.webhookLabel}
          value={webhookSecretHash}
          placeholder={definition.webhookPlaceholder}
          help={
            hasWebhookSecret
              ? "A webhook secret is already stored. Enter a new value only if you want to replace it."
              : definition.webhookHelp
          }
          visible={visibility.webhookSecretHash}
          onChange={setWebhookSecretHash}
          onToggleVisibility={() =>
            setVisibility((previous) => ({
              ...previous,
              webhookSecretHash: !previous.webhookSecretHash,
            }))
          }
        />
      </div>

      <div className="flex flex-col gap-3 border-t border-[#edf0ec] pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          <span className="inline-flex items-center gap-2 text-[10px] text-[#737e76]">
            <span
              className={`h-1.5 w-1.5 rounded-full ${hasSecretKey ? "bg-[#43866a]" : "bg-[#c49a55]"
                }`}
            />
            API key {hasSecretKey ? "stored" : "missing"}
          </span>

          <span className="inline-flex items-center gap-2 text-[10px] text-[#737e76]">
            <span
              className={`h-1.5 w-1.5 rounded-full ${hasWebhookSecret ? "bg-[#43866a]" : "bg-[#c49a55]"
                }`}
            />
            Webhook secret {hasWebhookSecret ? "stored" : "missing"}
          </span>
        </div>

        <button
          type="submit"
          disabled={!canSubmit || saving}
          className="inline-flex h-9 shrink-0 items-center justify-center gap-2 bg-[#176b60] px-4 text-[11px] font-semibold text-white transition-colors hover:bg-[#11584f] disabled:cursor-not-allowed disabled:opacity-45"
        >
          {saving && (
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
          )}
          {saving
            ? "Saving…"
            : existing
              ? "Save credentials"
              : "Connect provider"}
        </button>
      </div>

      {error && (
        <p
          role="alert"
          className="border-l-2 border-[#bd6257] bg-[#fbf4f2] px-3 py-2 text-[11px] leading-5 text-[#91483f]"
        >
          {error}
        </p>
      )}
    </form>
  );
}

function WebhookSection({
  provider,
  hasWebhookUrl,
  onGenerate,
}: {
  provider: PaymentProvider;
  hasWebhookUrl: boolean;
  onGenerate: (
    provider: PaymentProvider,
  ) => Promise<{ webhookUrl: string; generated: boolean }>;
}) {
  const [webhookUrl, setWebhookUrl] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGenerate() {
    setGenerating(true);
    setError(null);
    setCopied(false);

    try {
      const result = await onGenerate(provider);
      setWebhookUrl(result.webhookUrl);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to retrieve webhook URL.",
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleCopy() {
    if (!webhookUrl) return;

    try {
      await navigator.clipboard.writeText(webhookUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Unable to access your clipboard. Copy the URL manually.");
    }
  }

  return (
    <div className="min-w-0 border-t border-[#e9ede8] pt-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h3 className="text-[12px] font-semibold text-[#344039]">
            Incoming webhook
          </h3>
          <p className="mt-1 max-w-md text-[11px] leading-5 text-[#818b83]">
            Point your {provider === "paystack" ? "Paystack" : "Flutterwave"}{" "}
            webhook configuration to this endpoint to receive payment events.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleGenerate()}
          disabled={generating}
          className="inline-flex h-8 shrink-0 items-center justify-center gap-2 border border-[#dce2db] bg-white px-3 text-[10px] font-semibold text-[#465149] transition-colors hover:border-[#b9c9bc] hover:bg-[#f7faf7] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {generating && (
            <span className="h-3 w-3 animate-spin rounded-full border-2 border-[#cbd9ce] border-t-[#176b60]" />
          )}
          {generating
            ? "Retrieving…"
            : hasWebhookUrl
              ? "Retrieve URL"
              : "Generate URL"}
        </button>
      </div>

      {webhookUrl && (
        <div className="mt-4 min-w-0">
          <div className="flex min-w-0 flex-col gap-2 border border-[#dce3dc] bg-[#f7f9f6] p-2 sm:flex-row sm:items-center">
            <code className="min-w-0 flex-1 break-all px-2 py-1 font-mono text-[10px] leading-5 text-[#3c5143]">
              {webhookUrl}
            </code>

            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex h-8 shrink-0 items-center justify-center gap-2 border border-[#dce2db] bg-white px-3 text-[10px] font-semibold text-[#465149] transition-colors hover:bg-[#edf4ee]"
            >
              <CopyIcon />
              {copied ? "Copied" : "Copy URL"}
            </button>
          </div>

          <p className="mt-2 text-[10px] leading-5 text-[#89948b]">
            Configure this exact URL in your provider dashboard. The token
            embedded in the URL is sensitive; do not expose it publicly.
          </p>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 text-[11px] leading-5 text-[#a34d43]">
          {error}
        </p>
      )}
    </div>
  );
}

function ProviderHeader({
  definition,
  provider,
  toggling,
  onToggle,
}: {
  definition: ProviderDefinition;
  provider?: ProviderConfigRecord;
  toggling?: boolean;
  onToggle?: () => void;
}) {
  return (
    <div className="flex flex-col gap-4 border-b border-[#e9ede8] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <span
          className={`h-8 w-[3px] shrink-0 ${definition.id === "paystack" ? "bg-[#00a878]" : "bg-[#ed7b36]"
            }`}
          aria-hidden="true"
        />

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <h2 className="text-[15px] font-semibold tracking-[-0.025em] text-[#26312a]">
              {definition.name}
            </h2>
            <span className="font-mono text-[10px] text-[#9aa39b]">
              {definition.id}
            </span>
          </div>

          <p className="mt-1 text-[11px] text-[#818b83]">
            {definition.description}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3 sm:justify-end">
        {provider ? (
          <>
            <StatusBadge status={provider.isActive ? "active" : "inactive"} />

            <button
              type="button"
              disabled={toggling}
              onClick={onToggle}
              className={`inline-flex h-8 items-center justify-center gap-2 border px-3 text-[10px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${provider.isActive
                  ? "border-[#dce2db] bg-white text-[#59645c] hover:border-[#c5cec5] hover:bg-[#f7f9f6]"
                  : "border-[#176b60] bg-[#176b60] text-white hover:bg-[#11584f]"
                }`}
            >
              {toggling && (
                <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
              )}
              {toggling
                ? "Updating…"
                : provider.isActive
                  ? "Deactivate"
                  : "Activate"}
            </button>
          </>
        ) : (
          <span className="border border-[#e6e9e4] px-2 py-1 font-mono text-[9px] uppercase tracking-[0.08em] text-[#89948b]">
            Not connected
          </span>
        )}
      </div>
    </div>
  );
}

function ProviderCard({
  provider,
  toggling,
  saving,
  onToggle,
  onSaveCredentials,
  onGenerateWebhook,
}: {
  provider: ProviderConfigRecord;
  toggling: boolean;
  saving: boolean;
  onToggle: () => void;
  onSaveCredentials: (credentials: ProviderCredentials) => Promise<void>;
  onGenerateWebhook: (
    provider: PaymentProvider,
  ) => Promise<{ webhookUrl: string; generated: boolean }>;
}) {
  const normalized = provider.provider.toLowerCase() as PaymentProvider;
  const definition = PROVIDERS.find((item) => item.id === normalized);

  if (!definition) return null;

  return (
    <section className="min-w-0 border border-[#dfe5de] bg-white">
      <ProviderHeader
        definition={definition}
        provider={provider}
        toggling={toggling}
        onToggle={onToggle}
      />

      <div className="grid min-w-0 gap-6 px-5 py-5 sm:px-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(230px,0.65fr)] lg:gap-8">
        <div className="min-w-0">
          <SectionLabel number="01">API credentials</SectionLabel>

          <CredentialForm
            provider={normalized}
            existing={provider}
            saving={saving}
            onSave={onSaveCredentials}
          />
        </div>

        <div className="min-w-0 border-t border-[#e9ede8] pt-5 lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0">
          <SectionLabel number="02">Webhook endpoint</SectionLabel>

          <WebhookSection
            provider={normalized}
            hasWebhookUrl={provider.hasWebhookUrl}
            onGenerate={onGenerateWebhook}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-[#e9ede8] bg-[#fafbf9] px-5 py-3 text-[10px] text-[#89948b] sm:px-6">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>
            API key:{" "}
            <span className="font-medium text-[#59645c]">
              {provider.hasSecretKey ? "Stored" : "Missing"}
            </span>
          </span>
          <span>
            Webhook secret:{" "}
            <span className="font-medium text-[#59645c]">
              {provider.hasWebhookSecret ? "Stored" : "Missing"}
            </span>
          </span>
        </div>

        <span className="tabular-nums">
          Updated {formatDateTime(provider.updatedAt)}
        </span>
      </div>
    </section>
  );
}

function NewProviderCard({
  provider,
  saving,
  onSave,
}: {
  provider: PaymentProvider;
  saving: boolean;
  onSave: (credentials: ProviderCredentials) => Promise<void>;
}) {
  const definition = PROVIDERS.find((item) => item.id === provider)!;

  return (
    <section className="min-w-0 border border-[#dfe5de] bg-white">
      <ProviderHeader definition={definition} />

      <div className="grid gap-6 px-5 py-5 sm:px-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(230px,0.65fr)] lg:gap-8">
        <div className="min-w-0">
          <SectionLabel number="01">API credentials</SectionLabel>

          <CredentialForm
            provider={provider}
            saving={saving}
            onSave={onSave}
          />
        </div>

        <div className="border-t border-[#e9ede8] pt-5 lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0">
          <SectionLabel number="02">Before you connect</SectionLabel>

          <div className="space-y-4 text-[11px] leading-[1.7] text-[#818b83]">
            <p>
              Add your provider API credentials to make this gateway
              available to your project.
            </p>
            <p>
              You can save either credential first and provide the other
              later. Existing credentials are never returned to the
              dashboard.
            </p>
            <p>
              Once connected, you can generate a webhook endpoint and
              configure it in your provider dashboard.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function LoadingState() {
  return (
    <div className="flex min-h-[220px] items-center justify-center border border-[#dfe5de] bg-white">
      <div className="flex items-center gap-3 text-[11px] text-[#818b83]">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#dce5dd] border-t-[#176b60]" />
        Loading provider configurations…
      </div>
    </div>
  );
}

export default function ProvidersPage() {
  const router = useRouter();
  const { activeProjectId } = useProject();

  const [providers, setProviders] = useState<ProviderConfigRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toggling, setToggling] = useState<string | null>(null);
  const [savingProvider, setSavingProvider] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const loadProviders = useCallback(async () => {
    if (!activeProjectId) {
      setProviders([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const data = await apiClient.getProviders(activeProjectId);
      setProviders(data);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to load providers.";

      if (isAuthError(message)) {
        router.replace("/login");
        return;
      }

      setError(message);
    } finally {
      setLoading(false);
    }
  }, [activeProjectId, router]);

  useEffect(() => {
    void loadProviders();
  }, [loadProviders]);

  const saveCredentials = async (
    provider: PaymentProvider,
    credentials: ProviderCredentials,
  ) => {
    if (!activeProjectId) throw new Error("Select a project first.");

    const payload = {
      ...(credentials.secretKey
        ? { secretKey: credentials.secretKey }
        : {}),
      ...(credentials.webhookSecretHash
        ? { webhookSecretHash: credentials.webhookSecretHash }
        : {}),
    };

    if (!Object.keys(payload).length) {
      throw new Error("Enter at least one credential.");
    }

    setSavingProvider(provider);
    setNotice(null);

    try {
      const existing = providers.some(
        (item) => item.provider === provider,
      );

      if (existing) {
        await apiClient.updateProviderCredentials(
          provider,
          activeProjectId,
          payload,
        );
      } else {
        await apiClient.createProviderCredentials(
          provider,
          activeProjectId,
          payload,
        );
      }

      await loadProviders();

      setNotice({
        type: "success",
        message: `${provider === "paystack" ? "Paystack" : "Flutterwave"
          } credentials saved.`,
      });
    } finally {
      setSavingProvider(null);
    }
  };

  const toggleStatus = async (
    providerName: string,
    currentStatus: boolean,
  ) => {
    if (toggling || !activeProjectId) return;

    setToggling(providerName);
    setNotice(null);

    try {
      const updated = await apiClient.updateProviderStatus(
        providerName,
        !currentStatus,
        activeProjectId,
      );

      setProviders((previous) =>
        previous.map((provider) =>
          provider.provider === providerName ? updated : provider,
        ),
      );

      setNotice({
        type: "success",
        message: `${providerName} has been ${updated.isActive ? "activated" : "deactivated"
          }.`,
      });
    } catch (err) {
      setNotice({
        type: "error",
        message:
          err instanceof Error ? err.message : "Failed to update provider.",
      });
    } finally {
      setToggling(null);
    }
  };

  const generateWebhook = async (provider: PaymentProvider) => {
    if (!activeProjectId) throw new Error("Select a project first.");

    const result = await apiClient.generateProviderWebhookUrl(
      activeProjectId,
      provider,
    );

    setProviders((previous) =>
      previous.map((item) =>
        item.provider === provider
          ? { ...item, hasWebhookUrl: true }
          : item,
      ),
    );

    return result;
  };

  const configuredProviders = providers.filter((provider) =>
    PROVIDERS.some(
      (definition) => definition.id === provider.provider.toLowerCase(),
    ),
  );

  const missingProviders = PROVIDERS.filter(
    (definition) =>
      !configuredProviders.some(
        (provider) => provider.provider.toLowerCase() === definition.id,
      ),
  );

  const activeCount = configuredProviders.filter(
    (provider) => provider.isActive,
  ).length;

  if (!activeProjectId) {
    return (
      <main className="mx-auto w-full max-w-[1280px] space-y-7 pb-10">
        <header className="border-b border-[#e5e8e3] pb-5">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.13em] text-[#89928b]">
            Configuration / Providers
          </p>
          <h1 className="text-[25px] font-semibold tracking-[-0.045em] text-[#1c2420]">
            Payment providers
          </h1>
          <p className="mt-1.5 text-[12px] text-[#727d75]">
            Configure the payment gateways used by your project.
          </p>
        </header>

        <div className="border border-dashed border-[#d6dfd5] bg-white px-6 py-14 text-center">
          <h2 className="text-[13px] font-semibold text-[#354139]">
            No project selected
          </h2>
          <p className="mx-auto mt-2 max-w-sm text-[11px] leading-5 text-[#879189]">
            Select a project from the sidebar before configuring its payment
            providers.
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
            <span>Configuration</span>
            <span className="text-[#c3c9c3]">/</span>
            <span className="text-[#53615a]">Providers</span>
          </div>

          <h1 className="text-[25px] font-semibold tracking-[-0.045em] text-[#1c2420]">
            Payment providers
          </h1>

          <p className="mt-1.5 max-w-xl text-[12px] leading-5 text-[#727d75]">
            Manage gateway credentials, activation, and webhook endpoints
            for this project.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadProviders()}
          disabled={loading}
          className="inline-flex h-8 shrink-0 items-center justify-center gap-2 self-start border border-[#dce1db] bg-white px-3 text-[11px] font-semibold text-[#465149] transition-colors hover:border-[#bdc8bf] hover:bg-[#f8faf8] disabled:cursor-not-allowed disabled:opacity-50 sm:self-auto"
        >
          <RefreshIcon spinning={loading} />
          {loading ? "Refreshing" : "Refresh"}
        </button>
      </header>

      {notice && <NoticeBanner notice={notice} />}

      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 border-l-2 border-[#bd6257] bg-[#fbf4f2] px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-[#91483f]">
              Unable to load payment providers
            </p>
            <p className="mt-1 break-words text-[11px] leading-5 text-[#a45e57]">
              {error}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadProviders()}
            className="h-8 shrink-0 self-start border border-[#e9c7c3] bg-white px-3 text-[10px] font-semibold text-[#9d4941] hover:bg-[#fff0ee] sm:self-center"
          >
            Try again
          </button>
        </div>
      )}

      {loading && providers.length === 0 ? (
        <LoadingState />
      ) : (
        <>
          <section className="flex flex-wrap items-center gap-x-7 gap-y-3 border-b border-[#e5e8e3] pb-4">
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-[18px] font-semibold tracking-[-0.04em] text-[#26312a]">
                {configuredProviders.length}
              </span>
              <span className="text-[10px] text-[#818b83]">
                Connected
              </span>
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
              <span className="font-mono text-[18px] font-semibold tracking-[-0.04em] text-[#a47b42]">
                {missingProviders.length}
              </span>
              <span className="text-[10px] text-[#818b83]">
                Available to connect
              </span>
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-[13px] font-semibold text-[#344039]">
                Configured providers
              </h2>
              <span className="font-mono text-[10px] text-[#9aa39b]">
                {String(configuredProviders.length).padStart(2, "0")} / 02
              </span>
            </div>

            {configuredProviders.length > 0 ? (
              <div className="space-y-4">
                {configuredProviders.map((provider) => (
                  <ProviderCard
                    key={provider.id}
                    provider={provider}
                    toggling={toggling === provider.provider}
                    saving={savingProvider === provider.provider}
                    onToggle={() =>
                      void toggleStatus(
                        provider.provider,
                        provider.isActive,
                      )
                    }
                    onSaveCredentials={(credentials) =>
                      saveCredentials(
                        provider.provider.toLowerCase() as PaymentProvider,
                        credentials,
                      )
                    }
                    onGenerateWebhook={generateWebhook}
                  />
                ))}
              </div>
            ) : (
              <div className="border border-[#dfe5de] bg-white px-5 py-6">
                <h3 className="text-[12px] font-semibold text-[#344039]">
                  No providers configured
                </h3>
                <p className="mt-1.5 max-w-xl text-[11px] leading-5 text-[#818b83]">
                  Connect Paystack or Flutterwave below. A provider
                  configuration will be created when you save its credentials.
                </p>
              </div>
            )}
          </section>

          {missingProviders.length > 0 && (
            <section className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="text-[13px] font-semibold text-[#344039]">
                    Available providers
                  </h2>
                  <p className="mt-1 text-[11px] text-[#818b83]">
                    Add another gateway to this project.
                  </p>
                </div>

                <span className="font-mono text-[10px] text-[#9aa39b]">
                  {String(missingProviders.length).padStart(2, "0")}{" "}
                  available
                </span>
              </div>

              <div className="space-y-4">
                {missingProviders.map((definition) => (
                  <NewProviderCard
                    key={definition.id}
                    provider={definition.id}
                    saving={savingProvider === definition.id}
                    onSave={(credentials) =>
                      saveCredentials(definition.id, credentials)
                    }
                  />
                ))}
              </div>
            </section>
          )}
        </>
      )}

      <footer className="border-t border-[#e5e8e3] pt-4">
        <div className="flex items-start gap-3">
          <span
            className="mt-0.5 font-mono text-[10px] text-[#89948b]"
            aria-hidden="true"
          >
            i
          </span>
          <div>
            <h3 className="text-[10px] font-semibold text-[#59645c]">
              Credential security
            </h3>
            <p className="mt-1 max-w-3xl text-[10px] leading-[1.7] text-[#89948b]">
              Credentials are sent to your authenticated API and are not
              displayed again after saving. Keep secret keys and generated
              webhook URLs private. Use test credentials during development
              and live credentials only when you are ready to accept real
              payments.
            </p>
          </div>
        </div>
      </footer>
    </main>
  );
}
