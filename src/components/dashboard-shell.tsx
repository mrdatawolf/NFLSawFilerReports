import "server-only";
import type { ReactNode } from "react";
import { version } from "../../package.json";
import { DashboardNavigation } from "./dashboard-navigation";

function StatusFooter() {
  return <footer className="status-footer">
    <span className="online"><span aria-hidden="true">●</span> ONLINE</span>
    <span className="offline"><span aria-hidden="true">●</span> DATA UNAVAILABLE</span>
    <span className="version">v{version}</span>
  </footer>;
}

export function DashboardShell({ children }: { children: ReactNode }) {
  return <>
    <DashboardNavigation />
    <main id="main" tabIndex={-1}>{children}</main>
    <StatusFooter />
  </>;
}
