
/**
 * Semantic Status Indicator
 *
 * Used across transactions, refunds, webhooks,
 * provider connections and operational states.
 */

export interface StatusBadgeProps {
  status: string;
}

type StatusTone = "success" | "warning" | "danger" | "neutral";

interface StatusDefinition {
  tone: StatusTone;
  label: string;
}

const STATUS_MAP: Record<string, StatusDefinition> = {
  // Successful states
  succeeded: { tone: "success", label: "Succeeded" },
  success: { tone: "success", label: "Success" },
  successful: { tone: "success", label: "Successful" },
  completed: { tone: "success", label: "Completed" },
  processed: { tone: "success", label: "Processed" },
  active: { tone: "success", label: "Active" },

  // In-progress and attention states
  pending: { tone: "warning", label: "Pending" },
  processing: { tone: "warning", label: "Processing" },
  "needs-attention": { tone: "warning", label: "Needs attention" },
  needs_attention: { tone: "warning", label: "Needs attention" },
  retrying: { tone: "warning", label: "Retrying" },

  // Failure states
  failed: { tone: "danger", label: "Failed" },
  abandoned: { tone: "danger", label: "Abandoned" },
  dead_letter: { tone: "danger", label: "Dead letter" },
  error: { tone: "danger", label: "Error" },

  // Neutral states
  reversed: { tone: "neutral", label: "Reversed" },
  inactive: { tone: "neutral", label: "Inactive" },
};

function normaliseStatus(status: string): string {
  return status.trim().toLowerCase();
}

function formatStatusLabel(status: string): string {
  return status
    .trim()
    .replace(/[_-]+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function resolveStatus(status: string): StatusDefinition {
  const normalised = normaliseStatus(status);

  return (
    STATUS_MAP[normalised] ?? {
      tone: "neutral",
      label: formatStatusLabel(status) || "Unknown",
    }
  );
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const { tone, label } = resolveStatus(status);

  return (
    <span
      className={`status-badge status-${tone}`}
      role="status"
      aria-label={`Status: ${label}`}
    >
      <span className="status-dot" aria-hidden="true" />
      <span className="status-label">{label}</span>
    </span>
  );
}
