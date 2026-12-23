"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { apiClient } from "@/lib/api-client";

export default function LoginPage() {
  const router = useRouter();
  const [secret, setSecret] = useState("");
  const [showSecret, setShowSecret] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!secret.trim()) {
      setError("Enter your dashboard auth secret to continue.");
      return;
    }

    setSubmitting(true);
    try {
      await apiClient.login(secret);
      router.replace("/");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to authenticate.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px 16px",
      }}
    >
      <div className="panel" style={{ width: "100%", maxWidth: 400 }}>
        <div
          className="panel-header"
          style={{ gap: 10, justifyContent: "flex-start" }}
        >
          <span className="brand-mark" aria-hidden="true">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2.5 8h11M9.5 4l4 4-4 4" />
            </svg>
          </span>
          <div>
            <h1 className="panel-title" style={{ fontSize: 15 }}>
              PayBridge Console
            </h1>
            <p className="muted" style={{ margin: 0, fontSize: 12 }}>
              Operator authentication
            </p>
          </div>
        </div>

        <form className="panel-body" onSubmit={(e) => void handleSubmit(e)}>
          {error ? (
            <div className="alert alert-danger" role="alert">
              <span>{error}</span>
            </div>
          ) : null}

          <div style={{ marginBottom: 14 }}>
            <label htmlFor="dashboard-secret" className="field-label">
              Dashboard secret
            </label>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                id="dashboard-secret"
                name="secret"
                type={showSecret ? "text" : "password"}
                className="input mono"
                style={{ flex: 1, minWidth: 0 }}
                placeholder="DASHBOARD_AUTH_SECRET"
                autoComplete="current-password"
                autoFocus
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                disabled={submitting}
              />
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowSecret((prev) => !prev)}
                aria-label={showSecret ? "Hide secret" : "Show secret"}
              >
                {showSecret ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: "100%" }}
            disabled={submitting}
          >
            {submitting ? "Verifying…" : "Sign in"}
          </button>

          <p
            className="muted"
            style={{ margin: "14px 0 0", fontSize: 12, lineHeight: 1.5 }}
          >
            Verified server-side and stored in an <span className="mono">HttpOnly</span>{" "}
            session cookie. The secret is never saved in browser storage.
          </p>
        </form>
      </div>
    </div>
  );
}
