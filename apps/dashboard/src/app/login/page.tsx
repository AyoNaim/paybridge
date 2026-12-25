
"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

import { signIn, signUp } from "@/lib/auth-client";

function PayBridgeMark() {
  return (
    <span className="login-brand-mark" aria-hidden="true">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M3.5 12h16" />
        <path d="m13.5 6 6 6-6 6" />
      </svg>
    </span>
  );
}

function LockIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect x="3.5" y="8.5" width="13" height="9" rx="2" />
      <path d="M6.5 8.5V6a3.5 3.5 0 0 1 7 0v2.5" />
      <path d="M10 12v2" />
    </svg>
  );
}

function EyeIcon({ visible }: { visible: boolean }) {
  return visible ? (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M2 2l16 16" />
      <path d="M8.6 8.6a2 2 0 0 0 2.8 2.8" />
      <path d="M7.1 4.4A9.5 9.5 0 0 1 10 4c4.5 0 7.5 4.5 7.5 4.5a9.8 9.8 0 0 1-2.2 2.6" />
      <path d="M5.5 5.5A10.8 10.8 0 0 0 2.5 8.5S5.5 13 10 13c.8 0 1.5-.2 2.2-.4" />
    </svg>
  ) : (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M2.5 10s3-5 7.5-5 7.5 5 7.5 5-3 5-7.5 5-7.5-5-7.5-5Z" />
      <circle cx="10" cy="10" r="2" />
    </svg>
  );
}

export default function LoginPage() {
  const router = useRouter();

  const [mode, setMode] = useState<"signIn" | "signUp">("signIn");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError("Enter your email address and password to continue.");
      return;
    }

    setSubmitting(true);

    try {
      if (mode === "signUp") {
        if (!name.trim()) {
          setError("Enter your name to continue.");
          return;
        }
        const { error: authError } = await signUp.email({
          email: email.trim(),
          password,
          name: name.trim(),
        });
        if (authError) {
          setError(authError.message || "Unable to create account.");
          return;
        }
      } else {
        const { error: authError } = await signIn.email({
          email: email.trim(),
          password,
        });
        if (authError) {
          setError(authError.message || "Invalid email address or password.");
          return;
        }
      }

      router.replace("/");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : `Unable to ${mode === "signUp" ? "create account" : "authenticate"}. Please try again.`,
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="login-page">
      <div className="login-background-grid" aria-hidden="true" />

      <div className="login-layout">
        <section className="login-intro">
          <Link href="/" className="login-brand">
            <PayBridgeMark />
            <span>PayBridge</span>
            <span className="login-brand-suffix">DEVELOPER CONSOLE</span>
          </Link>

          <div className="login-intro-content">
            <div className="login-overline">
              <span className="login-overline-line" />
              PAYMENT INFRASTRUCTURE
            </div>

            <h1>
              One interface.
              <br />
              <span>Every transaction.</span>
            </h1>

            <p className="login-intro-description">
              Your operational view into payment activity, provider
              integrations and webhook delivery.
            </p>

            <div className="login-capabilities">
              <div className="login-capability">
                <span className="login-capability-index">01</span>
                <span>Transaction visibility</span>
              </div>
              <div className="login-capability">
                <span className="login-capability-index">02</span>
                <span>Webhook inspection</span>
              </div>
              <div className="login-capability">
                <span className="login-capability-index">03</span>
                <span>Provider management</span>
              </div>
            </div>
          </div>

          <div className="login-intro-footer">
            <span>BUILT FOR DEVELOPERS</span>
            <span className="login-footer-divider" />
            <span>PAYBRIDGE © 2026</span>
          </div>
        </section>

        <section className="login-auth-section">
          <div className="login-auth-panel">
            <div className="login-auth-heading">
              <div className="login-auth-icon">
                <LockIcon />
              </div>

              <div className="login-auth-eyebrow">
                RESTRICTED ACCESS
              </div>

              {mode === "signUp" ? (
                <>
                  <h2>Create an account.</h2>
                  <p>
                    Join PayBridge to inspect transactions, provider integrations
                    and webhook delivery.
                  </p>
                </>
              ) : (
                <>
                  <h2>Welcome back.</h2>
                  <p>
                    Sign in with your email and password to access your
                    PayBridge workspace.
                  </p>
                </>
              )}
            </div>

            <form
              className="login-form"
              onSubmit={(event) => void handleSubmit(event)}
            >
              {error && (
                <div className="login-error" role="alert" id="login-error">
                  <span className="login-error-indicator" />
                  <span>{error}</span>
                </div>
              )}

              {mode === "signUp" && (
                <div className="login-field">
                  <label htmlFor="dashboard-name">
                    Full name
                    <span>REQUIRED</span>
                  </label>

                  <div className="login-input-wrap">
                    <input
                      id="dashboard-name"
                      name="name"
                      type="text"
                      placeholder="John Doe"
                      autoComplete="name"
                      autoCapitalize="words"
                      required
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      disabled={submitting}
                      aria-invalid={Boolean(error)}
                    />
                  </div>
                </div>
              )}

              <div className="login-field">
                <label htmlFor="dashboard-email">
                  Email address
                  <span>REQUIRED</span>
                </label>

                <div className="login-input-wrap">
                  <input
                    id="dashboard-email"
                    name="email"
                    type="email"
                    placeholder="you@example.com"
                    autoComplete="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    autoFocus
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    disabled={submitting}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? "login-error" : "login-security-note"}
                  />
                </div>
              </div>

              <div className="login-field">
                <label htmlFor="dashboard-password">
                  Password
                  <span>REQUIRED</span>
                </label>

                <div className="login-input-wrap">
                  <input
                    id="dashboard-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    disabled={submitting}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? "login-error" : "login-security-note"}
                  />

                  <button
                    type="button"
                    className="login-visibility-button"
                    onClick={() => setShowPassword((previous) => !previous)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    disabled={submitting}
                  >
                    <EyeIcon visible={showPassword} />
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="login-submit"
                disabled={submitting}
              >
                <span>
                  {submitting
                    ? mode === "signUp"
                      ? "Creating account"
                      : "Verifying credentials"
                    : mode === "signUp"
                      ? "Create account"
                      : "Access console"}
                </span>

                {submitting ? (
                  <span className="login-spinner" aria-hidden="true" />
                ) : (
                  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <path d="M3 10h13M11 5l5 5-5 5" />
                  </svg>
                )}
              </button>

              <div className="login-security-note" id="login-security-note">
                <LockIcon />
                <p>
                  Your credentials are securely verified by Better Auth.
                  Your authenticated session is maintained using an{" "}
                  <span>HttpOnly</span> cookie, not browser storage.
                </p>
              </div>
            </form>

            <p className="login-mode-toggle">
              <span>
                {mode === "signIn"
                  ? "Don't have an account? "
                  : "Already have an account? "}
              </span>
              <button
                type="button"
                className="login-mode-link"
                onClick={() => setMode(mode === "signIn" ? "signUp" : "signIn")}
              >
                {mode === "signIn" ? "Sign up" : "Sign in"}
              </button>
            </p>

            <div className="login-auth-footer">
              <span>PAYBRIDGE AUTHENTICATION</span>
              <span className="login-auth-version">PB / CONSOLE</span>
            </div>
          </div>

          <p className="login-outside-note">
            Authorized operators only.
          </p>
        </section>
      </div>
    </main>
  );
}
