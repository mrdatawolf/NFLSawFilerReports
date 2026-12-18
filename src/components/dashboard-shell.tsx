import Link from "next/link";
import type { ReactNode } from "react";

export function DashboardShell({ children }: { children: ReactNode }) {
  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <header className="site-header">
      <p className="brand">NFL · Saw Filer Reports</p>
      <nav aria-label="Main navigation">
        <Link href="/">Home</Link>
        <Link href="/hours-ran">Hours ran · All saws</Link>
        <Link href="/hours-ran/saw">Hours ran · Saw</Link>
        <Link href="/times-ran-vs-total-hours">Times Ran vs Total Hours</Link>
        <Link href="/times-ran">Times Ran vs Avg Hours Ran</Link>
        <Link href="/early-changes">Early Changes</Link>
        <Link href="/saw-changes">Saw Changes</Link>
        <Link href="/side-grinding">Side Grinding</Link>
      </nav>
    </header>
    <main id="main">{children}</main>
  </>;
}
