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
    <div className="pagination" role="navigation" aria-label="Pagination">
      <span>
        {total === 0 ? (
          "No results"
        ) : (
          <>
            Showing <strong className="mono">{start}–{end}</strong> of{" "}
            <strong className="mono">{total}</strong>
          </>
        )}
      </span>

      <div className="pagination-controls">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={!canPrev}
          onClick={() => onPageChange(page - 1)}
        >
          Previous
        </button>
        <span className="pagination-page">
          {page} / {totalPages}
        </span>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={!canNext}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}
