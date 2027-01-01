
"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import { apiClient } from "@/lib/api-client";
import { useProject } from "@/lib/project-context";
import { CreateProjectDialog } from "@/components/CreateProjectDialog";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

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
      <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <rect x="2.5" y="2.5" width="6" height="6" rx="1" />
        <rect x="11.5" y="2.5" width="6" height="6" rx="1" />
        <rect x="2.5" y="11.5" width="6" height="6" rx="1" />
        <rect x="11.5" y="11.5" width="6" height="6" rx="1" />
      </svg>
    ),
  },
  {
    href: "/transactions",
    label: "Transactions",
    match: (pathname) =>
      pathname === "/transactions" || pathname.startsWith("/transactions/"),
    icon: (
      <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path d="M3 6.5h13M12 2.5l4 4-4 4" />
        <path d="M17 13.5H4M8 9.5l-4 4 4 4" />
      </svg>
    ),
  },
  {
    href: "/webhooks",
    label: "Webhooks",
    match: (pathname) =>
      pathname === "/webhooks" || pathname.startsWith("/webhooks/"),
    icon: (
      <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <circle cx="5" cy="14" r="2.5" />
        <circle cx="15" cy="14" r="2.5" />
        <circle cx="10" cy="4" r="2.5" />
        <path d="m8.8 6.2-2.5 5.5M11.2 6.2l2.5 5.5M7.5 14h5" />
      </svg>
    ),
  },
  {
    href: "/webhook-endpoints",
    label: "Webhook endpoints",
    match: (pathname) =>
      pathname === "/webhook-endpoints" ||
      pathname.startsWith("/webhook-endpoints/"),
    icon: (
      <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <rect x="2.5" y="3.5" width="15" height="13" rx="1.5" />
        <path d="M6 7.5h8M6 10.5h4" />
        <circle cx="13.5" cy="13" r="1.5" />
      </svg>
    ),
  },
  {
    href: "/providers",
    label: "Providers",
    match: (pathname) =>
      pathname === "/providers" || pathname.startsWith("/providers/"),
    icon: (
      <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path d="M7 2.5v3M13 2.5v3M4.5 5.5h11v3a5.5 5.5 0 0 1-11 0v-3ZM10 14v3.5" />
      </svg>
    ),
  },
];

function ProjectSelector() {
  const { projects, activeProjectId, setActiveProject, loading } = useProject();

  if (loading) {
    return (
      <div className="project-selector">
        <div className="project-selector-spinner" />
        <span className="project-selector-loading">Loading projects…</span>
      </div>
    );
  }

  const activeProjects = projects.filter((p) => p.isActive && !p.archivedAt);
  const otherProjects = projects.filter(
    (p) => !p.isActive || p.archivedAt
  );

  return (
    <div className="project-selector">
      <div className="project-selector-section">
        <div className="project-selector-header">
          <span className="project-selector-label">Active projects</span>
          <CreateProjectDialog>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-6 w-6"
              aria-label="Create new project"
            >
              <Plus className="h-4 w-4" />
            </Button>
          </CreateProjectDialog>
        </div>

        <div className="project-selector-list">
          {activeProjects.length === 0 ? (
            <p className="project-selector-empty-text">No active projects.</p>
          ) : (
            activeProjects.map((project) => (
              <button
                key={project.id}
                type="button"
                onClick={() => setActiveProject(project.id)}
                className={`project-selector-item ${activeProjectId === project.id ? "active" : ""
                  }`}
              >
                <span className="project-selector-dot" />
                <span className="project-selector-name">{project.name}</span>
              </button>
            ))
          )}
        </div>

        {otherProjects.length > 0 && (
          <>
            <div className="project-selector-divider" />
            <span className="project-selector-label">Other projects</span>
            <div className="project-selector-list">
              {otherProjects.map((project) => (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => setActiveProject(project.id)}
                  className={`project-selector-item ${activeProjectId === project.id ? "active" : ""
                    }`}
                >
                  <span className="project-selector-dot muted" />
                  <span className="project-selector-name">{project.name}</span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg
        width="16"
        height="16"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M3 10h13M11 5l5 5-5 5" />
      </svg>
    </span>
  );
}

function LogoutIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M8 3H4.5A1.5 1.5 0 0 0 3 4.5v11A1.5 1.5 0 0 0 4.5 17H8" />
      <path d="m12 6 4 4-4 4M16 10H7" />
    </svg>
  );
}

export interface NavShellProps {
  children: ReactNode;
}

export function NavShell({ children }: NavShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileOpen]);

  if (pathname === "/login") {
    return <main>{children}</main>;
  }

  const handleLogout = async () => {
    if (signingOut) return;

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
      <header className="mobile-topbar">
        <Link
          href="/"
          className="mobile-brand"
          aria-label="PayBridge home"
        >
          <BrandMark />
          <span className="brand-name">PayBridge</span>
          <span className="brand-tag">dev</span>
        </Link>

        <button
          type="button"
          className={`mobile-menu-button${mobileOpen ? " is-open" : ""}`}
          aria-expanded={mobileOpen}
          aria-controls="paybridge-sidebar"
          aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
          onClick={() => setMobileOpen((previous) => !previous)}
        >
          {mobileOpen ? (
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path d="m5 5 10 10M15 5 5 15" />
            </svg>
          ) : (
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path d="M3 5.5h14M3 10h14M3 14.5h14" />
            </svg>
          )}
        </button>
      </header>

      {mobileOpen && (
        <button
          type="button"
          className="sidebar-overlay"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        id="paybridge-sidebar"
        className={`sidebar${mobileOpen ? " open" : ""}`}
        aria-label="Main navigation"
      >
        <Link href="/" className="sidebar-brand" aria-label="PayBridge home">
          <BrandMark />
          <span className="brand-name">PayBridge</span>
          <span className="brand-tag">dev</span>
        </Link>

        <div className="sidebar-divider" />

        <nav className="sidebar-nav" aria-label="Console">
          <div className="nav-section-label">
            <span>Workspace</span>
            <span className="nav-section-index">01</span>
          </div>

          <div className="nav-items">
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
                  <span className="nav-link-icon">{item.icon}</span>
                  <span className="nav-link-label">{item.label}</span>
                  {active && (
                    <span
                      className="nav-link-indicator"
                      aria-hidden="true"
                    />
                  )}
                </Link>
              );
            })}
          </div>
        </nav>

        <div className="sidebar-project-section">
          <ProjectSelector />
        </div>

        <div className="sidebar-bottom">
          <div className="sidebar-environment">
            <span className="environment-indicator" aria-hidden="true" />
            <span className="environment-label">Developer console</span>
            <span className="environment-tag">DEV</span>
          </div>

          <div className="sidebar-footer">
            <button
              type="button"
              className="sidebar-logout"
              disabled={signingOut}
              onClick={() => void handleLogout()}
            >
              <span className="logout-icon">
                <LogoutIcon />
              </span>
              <span>{signingOut ? "Signing out..." : "Sign out"}</span>
              <span className="logout-arrow" aria-hidden="true">
                ↗
              </span>
            </button>
          </div>
        </div>
      </aside>

      <main className="app-main">
        <div className="page-container">{children}</div>
      </main>
    </div>
  );
}
