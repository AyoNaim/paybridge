"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import { apiClient } from "@/lib/api-client";

interface NavItem {
  href: string;
  label: string;
  match: (pathname: string) => boolean;
  icon: ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "Overview",
    match: (pathname) => pathname === "/",
    icon: (
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2" y="2" width="5" height="5" rx="1" />
        <rect x="9" y="2" width="5" height="5" rx="1" />
        <rect x="2" y="9" width="5" height="5" rx="1" />
        <rect x="9" y="9" width="5" height="5" rx="1" />
      </svg>
    ),
  },
  {
    href: "/transactions",
    label: "Transactions",
    match: (pathname) =>
      pathname === "/transactions" || pathname.startsWith("/transactions/"),
    icon: (
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M2.5 5.5h11M11 3l2.5 2.5L11 8" />
        <path d="M13.5 10.5h-11M5 8l-2.5 2.5L5 13" />
      </svg>
    ),
  },
  {
    href: "/webhooks",
    label: "Webhooks",
    match: (pathname) =>
      pathname === "/webhooks" || pathname.startsWith("/webhooks/"),
    icon: (
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="4" cy="11.5" r="2" />
        <circle cx="12" cy="11.5" r="2" />
        <circle cx="8" cy="4.5" r="2" />
        <path d="M7 6.2 5 9.8M9 6.2l2 3.6M6 11.5h4" />
      </svg>
    ),
  },
  {
    href: "/providers",
    label: "Providers",
    match: (pathname) =>
      pathname === "/providers" || pathname.startsWith("/providers/"),
    icon: (
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 2.5v3M10 2.5v3M4 5.5h8v2.5a4 4 0 0 1-8 0V5.5ZM8 12v2" />
      </svg>
    ),
  },
];

export interface NavShellProps {
  children: ReactNode;
}

export function NavShell({ children }: NavShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  if (pathname === "/login") {
    return <main>{children}</main>;
  }

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await apiClient.logout();
    } finally {
      setSigningOut(false);
      router.replace("/login");
    }
  };

  return (
    <div className="app-shell">
      <div className="mobile-topbar">
        <Link href="/" className="brand-name" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <span className="brand-mark" aria-hidden="true">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2.5 8h11M9.5 4l4 4-4 4" />
            </svg>
          </span>
          PayBridge
        </Link>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          aria-expanded={mobileOpen}
          aria-label="Toggle navigation"
          onClick={() => setMobileOpen((prev) => !prev)}
        >
          {mobileOpen ? "Close" : "Menu"}
        </button>
      </div>

      <aside className={`sidebar${mobileOpen ? " open" : ""}`} aria-label="Main navigation">
        <div className="sidebar-brand">
          <span className="brand-mark" aria-hidden="true">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2.5 8h11M9.5 4l4 4-4 4" />
            </svg>
          </span>
          <span className="brand-name">PayBridge</span>
          <span className="brand-tag">dev</span>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section-label">Console</div>
          {NAV_ITEMS.map((item) => {
            const active = item.match(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-link${active ? " active" : ""}`}
                aria-current={active ? "page" : undefined}
                onClick={() => setMobileOpen(false)}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className="btn btn-ghost"
            style={{ width: "100%", justifyContent: "flex-start" }}
            disabled={signingOut}
            onClick={() => void handleLogout()}
          >
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 2.5H3.5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1H6M10.5 11.5 14 8l-3.5-3.5M14 8H6" />
            </svg>
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </aside>

      {mobileOpen ? (
        <div
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(17, 19, 24, 0.24)",
            zIndex: 20,
          }}
        />
      ) : null}

      <main className="app-main">
        <div className="page-container">{children}</div>
      </main>
    </div>
  );
}
