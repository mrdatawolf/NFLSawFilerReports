import { expect, test } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import Settings from "../src/app/settings/page";
import { DashboardShell } from "../src/components/dashboard-shell";
import { choices, defaults, parseDisplay, resolveMode } from "../src/lib/display";

test("missing, corrupt or invalid preferences restore all defaults", () => {
  expect(defaults).toEqual({ theme: "scada", mode: "dark", density: "normal" });
  for (const raw of [null, "{", "{}", "null", ...Object.keys(defaults).map(k =>
    JSON.stringify({ ...defaults, theme: "classic", [k]: "invalid" }))]) {
    expect(parseDisplay(raw, choices, defaults)).toEqual(defaults);
  }
});

test("compact and normal round trip independently of mode", () => {
  for (const density of choices.density) {
    const value = { theme: "classic", mode: "auto", density };
    expect(parseDisplay(JSON.stringify(value), choices, defaults)).toEqual(value);
  }
});

test("only Auto follows system changes", () => {
  expect(resolveMode("auto", true)).toBe("light");
  expect(resolveMode("auto", false)).toBe("dark");
  expect(resolveMode("dark", true)).toBe("dark");
  expect(resolveMode("light", false)).toBe("light");
});

test("shared navigation reaches grouped settings", () => {
  const html = renderToStaticMarkup(<DashboardShell><Settings /></DashboardShell>);
  expect(html).toContain('href="/settings"');
  expect(html.match(/type="radio"/g)).toHaveLength(8);
  expect(html.match(/checked=""/g)).toHaveLength(3);
  for (const label of ["Mode", "Theme", "Layout", "Reset to defaults"]) expect(html).toContain(label);
});

test("Menu starts collapsed and controls the main navigation", () => {
  const html = renderToStaticMarkup(<DashboardShell>Report</DashboardShell>);
  const toggle = html.match(/<button[^>]*>Menu<\/button>/)?.[0];
  expect(toggle).toContain('aria-expanded="false"');
  expect(toggle).toContain('aria-controls="main-nav"');
  expect(html).toMatch(/<nav[^>]*id="main-nav"/);
});
