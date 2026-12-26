
"use client";

import { useState, type FormEvent, type ReactNode } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useProject } from "@/lib/project-context";

export function CreateProjectDialog({
  children,
}: {
  children: ReactNode;
}) {
  const { createProject } = useProject();

  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resetForm = () => {
    setName("");
    setDescription("");
    setError(null);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (submitting) return;

    setOpen(nextOpen);

    if (!nextOpen) {
      resetForm();
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (submitting) return;

    const trimmedName = name.trim();
    const trimmedDescription = description.trim();

    if (!trimmedName) {
      setError("Enter a project name before continuing.");
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const project = await createProject(
        trimmedName,
        trimmedDescription || undefined
      );

      if (!project) {
        setError("The project could not be created. Please try again.");
        return;
      }

      setOpen(false);
      resetForm();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "We couldn't create your project. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{children}</DialogTrigger>

      <DialogContent className="gap-0 overflow-hidden border border-[#e2e6e0] bg-white p-0 text-[#202923] shadow-[0_24px_80px_rgba(20,30,24,0.16)] sm:max-w-[460px]">
        {/* Header */}
        <div className="px-6 pb-5 pt-6 sm:px-7 sm:pt-7">
          <DialogHeader className="text-left">
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg border border-[#dce9e2] bg-[#f0f6f2]">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="h-5 w-5 text-[#176b60]"
              >
                <path
                  d="M12 4v16M4 12h16"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </svg>
            </div>

            <DialogTitle className="text-[19px] font-semibold tracking-[-0.04em] text-[#202923]">
              Create a project
            </DialogTitle>

            <DialogDescription className="mt-1.5 max-w-[350px] text-[12px] leading-[1.7] text-[#7b867e]">
              Create an isolated workspace for a payment integration. Each
              project keeps its transactions and configuration separate.
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="h-px bg-[#edf0ec]" />

        {/* Form */}
        <form onSubmit={handleSubmit} className="grid gap-5 px-6 py-5 sm:px-7">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-md border border-[#f0d5d2] bg-[#fff8f7] px-3 py-2.5"
            >
              <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#f9e6e3] text-[10px] font-bold text-[#b64a40]">
                !
              </span>
              <p className="text-[11px] leading-5 text-[#983e36]">
                {error}
              </p>
            </div>
          )}

          <div className="grid gap-2">
            <label
              htmlFor="project-name"
              className="text-[11px] font-semibold text-[#465149]"
            >
              Project name
              <span className="ml-1 text-[#c15e52]">*</span>
            </label>

            <Input
              id="project-name"
              placeholder="e.g. Production, Sandbox, Billing"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (error) setError(null);
              }}
              autoFocus
              autoComplete="off"
              maxLength={100}
              required
              disabled={submitting}
              aria-invalid={Boolean(error && !name.trim())}
              className="h-10 rounded-md border-[#dfe4de] bg-white px-3 text-[12px] text-[#29332c] shadow-none placeholder:text-[#a2aaa3] focus-visible:border-[#176b60] focus-visible:ring-2 focus-visible:ring-[#176b60]/10"
            />

            <p className="text-[10px] leading-4 text-[#929b94]">
              Choose a recognizable name for this integration.
            </p>
          </div>

          <div className="grid gap-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="project-description"
                className="text-[11px] font-semibold text-[#465149]"
              >
                Description
              </label>
              <span className="text-[10px] text-[#a0a8a1]">Optional</span>
            </div>

            <Textarea
              id="project-description"
              placeholder="What will this project be used for?"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={3}
              maxLength={500}
              disabled={submitting}
              className="min-h-[88px] resize-none rounded-md border-[#dfe4de] bg-white px-3 py-2.5 text-[12px] leading-5 text-[#29332c] shadow-none placeholder:text-[#a2aaa3] focus-visible:border-[#176b60] focus-visible:ring-2 focus-visible:ring-[#176b60]/10"
            />

            <p className="text-right text-[10px] tabular-nums text-[#a0a8a1]">
              {description.length}/500
            </p>
          </div>

          {/* Actions */}
          <DialogFooter className="flex-row justify-end gap-2 border-t border-[#edf0ec] pt-4 sm:justify-end">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => handleOpenChange(false)}
              disabled={submitting}
              className="h-9 rounded-md px-4 text-[11px] font-semibold text-[#657168] hover:bg-[#f3f5f2] hover:text-[#354139]"
            >
              Cancel
            </Button>

            <Button
              type="submit"
              size="sm"
              disabled={submitting || !name.trim()}
              className="h-9 min-w-[125px] rounded-md bg-[#176b60] px-4 text-[11px] font-semibold text-white shadow-none transition-colors hover:bg-[#11584f] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {submitting ? (
                <span className="inline-flex items-center gap-2">
                  <span className="h-3 w-3 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Creating…
                </span>
              ) : (
                "Create project"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
