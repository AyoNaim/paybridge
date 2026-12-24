
"use client";

import type { PaginationMeta } from "@/lib/types";

export interface PaginationProps {
  pagination: PaginationMeta;
  onPageChange: (page: number) => void;
  disabled?: boolean | undefined;
}

export function Pagination({
  pagination,
  onPageChange,
  disabled = false,
}: PaginationProps) {
  const { page, limit, total, totalPages } = pagination;

  const start = total === 0 ? 0 : (page - 1) * limit + 1;
  const end = Math.min(page * limit, total);

  const canPrev = page > 1 && !disabled;
  const canNext = page < totalPages && !disabled;

  return (
    <nav className="pagination" aria-label="Pagination">
      <p className="pagination-summary" aria-live="polite">
        {total === 0 ? (
          "No results"
        ) : (
          <>
            Showing{" "}
            <strong className="mono">{start}–{end}</strong>
            {" "}of{" "}
            <strong className="mono">{total}</strong>
          </>
        )}
      </p>

      <div className="pagination-controls">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={!canPrev}
          onClick={() => onPageChange(page - 1)}
          aria-label="Go to previous page"
        >
          <span aria-hidden="true">←</span>
          <span>Previous</span>
        </button>

        <span
          className="pagination-page mono"
          aria-label={`Page ${page} of ${totalPages}`}
        >
          {totalPages > 0 ? `${page} / ${totalPages}` : "0 / 0"}
        </span>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={!canNext}
          onClick={() => onPageChange(page + 1)}
          aria-label="Go to next page"
        >
          <span>Next</span>
          <span aria-hidden="true">→</span>
        </button>
      </div>
    </nav>
  );
}
