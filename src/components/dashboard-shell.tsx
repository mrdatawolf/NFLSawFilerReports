"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { watchScheme } from "../lib/display";

const screens = [
  ["/", "Home"],
  ["/hours-ran", "Hours ran · All saws"],
  ["/hours-ran/saw", "Hours ran · Saw"],
  ["/times-ran-vs-total-hours", "Times Ran vs Total Hours"],
  ["/times-ran", "Times Ran vs Avg Hours Ran"],
  ["/early-changes", "Early Changes"],
  ["/saw-changes", "Saw Changes"],
  ["/side-grinding", "Side Grinding"],
  ["/settings", "Settings"],
];

export function DashboardShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => setMenuOpen(false), [path]);
  useEffect(watchScheme, []);
  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <header className="site-header">
      <strong>NFL · Saw Filer Reports</strong>
      <span className="online">● Online</span>
      <span className="offline">● Data unavailable</span>
      <button type="button" className="menu-toggle" aria-expanded={menuOpen}
        aria-controls="main-nav" onClick={() => setMenuOpen(open => !open)}>Menu</button>
    </header>
    <nav id="main-nav" data-open={menuOpen} aria-label="Main navigation">
      {screens.map(([href, label]) =>
        <Link key={href} href={href} onNavigate={() => setMenuOpen(false)} aria-current={path === href ? "page" : undefined}>
          {href === "/settings" && <span aria-hidden="true">⚙︎ </span>}{label}
        </Link>)}
    </nav>
    <main id="main" tabIndex={-1}>{children}</main>
  </>;
}
