import { bootstrap } from "../lib/display";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DashboardShell } from "../components/dashboard-shell";
import "./globals.css";

export const metadata: Metadata = {
  title: "Saw Filer Reports",
  description: "Mill saw reporting dashboard",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: bootstrap }} /></head><body><DashboardShell>{children}</DashboardShell></body></html>;
}
