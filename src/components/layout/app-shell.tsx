"use client";

import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const routeTitles: Record<string, string> = {
  "/": "Overview",
  "/login": "Sign in",
  "/schedule": "My Schedule",
  "/responsibilities": "Shared Responsibilities",
  "/complaints": "My Complaints",
  "/laundry": "Laundry",
  "/lost-found": "Lost & Found",
  "/meals/menu": "Meal menu",
  "/meals/arrangements": "My meal arrangements",
  "/notifications": "Notifications",
  "/room-management": "Room Management",
  "/warden/complaints": "Complaint Queue",
  "/warden/responsibility-assistance": "Warden Assistance",
  "/warden/lost-found": "Lost & Found claims",
  "/warden/meal-arrangements": "Meal audit and approvals",
  "/warden/portion-logs": "Meal portion audits",
  "/kitchen/menus": "Manage weekly menu",
  "/kitchen/meal-arrangements": "Meal arrangements",
  "/kitchen/portion-logs": "Meal portion logs",
  "/manager/complaints": "Escalated complaints",
  "/manager/meal-collection-windows": "Meal collection hours",
};

function NavigationIcon({ href }: { href: string }) {
  let path = "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z";
  if (href.includes("complaints")) path = "M4 4h16v12H9l-5 4V4zM8 8h8M8 12h5";
  else if (href.includes("schedule")) path = "M4 6h16v14H4zM8 3v6M16 3v6M4 11h16M8 15h2M14 15h2";
  else if (href.includes("responsibilit")) path = "M8 5H5v16h14V5h-3M8 3h8v4H8zM8 12l2 2 5-4M8 18h8";
  else if (href.includes("laundry")) path = "M4 3h16v18H4zM4 7h16M7 5h1M11 5h1M17 14a5 5 0 1 1-10 0 5 5 0 0 1 10 0z";
  else if (href.includes("lost-found")) path = "M5 7h14v14H5zM8 7V5a4 4 0 0 1 8 0v2M9 12h6M12 9v6";
  else if (href.includes("meal") || href.includes("menus") || href.includes("portion")) path = "M5 3v6M9 3v6M5 6h4M7 9v12M18 3c-3 2-4 6-4 9h4V3zM18 12v9";
  return <svg className="shell-link-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path} /></svg>;
}

export function ShellLink({ href, children }: { href: string; children: ReactNode }) {
  const pathname = usePathname();
  return (
    <Link href={href} className="shell-nav-link" aria-current={pathname === href ? "page" : undefined}>
      <NavigationIcon href={href} />
      <span>{children}</span>
    </Link>
  );
}

export function AppShell({ roleLabel, navigation, signOut, children }: {
  roleLabel: string;
  navigation: ReactNode;
  signOut: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  return (
    <div className="app-shell" onKeyDown={(event) => {
      if (event.key === "Escape" && menuOpen) {
        setMenuOpen(false);
        menuButton.current?.focus();
      }
    }}>
      <a className="shell-skip-link" href="#workspace-content">Skip to content</a>
      <header className="shell-topbar">
        <div className="shell-topbar-context">
          <button ref={menuButton} type="button" className="shell-menu-button" aria-expanded={menuOpen}
            aria-controls="workspace-navigation" onClick={() => setMenuOpen((open) => !open)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d={menuOpen ? "M6 6l12 12M6 18 18 6" : "M4 6h16M4 12h16M4 18h16"} /></svg>
            <span className="sr-only">{menuOpen ? "Close navigation" : "Open navigation"}</span>
          </button>
          <span className="shell-context-root">Hostel workspace</span>
          <span className="shell-context-separator" aria-hidden="true">/</span>
          <span className="shell-context-page">{routeTitles[pathname] ?? "Workspace"}</span>
        </div>
        <Link href="/notifications" className="shell-notifications" aria-current={pathname === "/notifications" ? "page" : undefined}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>
          <span>Notifications</span>
        </Link>
      </header>
      <aside id="workspace-navigation" className={`shell-sidebar${menuOpen ? " is-open" : ""}`}
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("a")) setMenuOpen(false);
        }}>
        <Link href="/" className="shell-brand">
          <span className="brand-mark" aria-hidden="true">H</span>
          <span>Hostel Management<span className="shell-brand-subtitle">System</span></span>
        </Link>
        <p className="shell-workspace-label">{roleLabel} workspace</p>
        {navigation}
        <footer className="shell-account">
          <div className="shell-account-identity">
            <span className="shell-account-mark" aria-hidden="true">{roleLabel.charAt(0)}</span>
            <div><p>{roleLabel}</p><span>Hostel account</span></div>
          </div>
          {signOut}
        </footer>
      </aside>
      <div id="workspace-content" className="shell-content" tabIndex={-1}>{children}</div>
    </div>
  );
}
