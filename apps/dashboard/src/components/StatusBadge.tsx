/**
 * Semantic status pill for transactions, refunds, webhooks, and provider states.
 */

export interface StatusBadgeProps {
  status: string;
}

type StatusTone = "success" | "warning" | "danger" | "neutral";

function resolveTone(status: string): StatusTone {
  switch (status.toLowerCase()) {
    case "succeeded":
    case "success":
    case "successful":
    case "completed":
    case "processed":
    case "active":
      return "success";
    case "pending":
    case "processing":
    case "needs-attention":
      return "warning";
    case "failed":
    case "abandoned":
    case "dead_letter":
    case "error":
      return "danger";
    case "reversed":
    case "inactive":
    default:
      return "neutral";
  }
}

function formatStatusLabel(status: string): string {
  return status.replace(/[_-]+/g, " ").toLowerCase();
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const tone = resolveTone(status);
  const label = formatStatusLabel(status);

  return (
    <span className={`status-badge status-${tone}`} role="status">
      <span className="status-dot" aria-hidden="true" />
      {label}
    </span>
  );
}
