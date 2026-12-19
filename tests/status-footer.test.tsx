import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import { version } from "../package.json";
import Home from "../src/app/page";
import Hours from "../src/app/hours-ran/page";
import Saw from "../src/app/hours-ran/saw/page";
import Total from "../src/app/times-ran-vs-total-hours/page";
import Times from "../src/app/times-ran/page";
import Early from "../src/app/early-changes/page";
import Changes from "../src/app/saw-changes/page";
import Grinding from "../src/app/side-grinding/page";
import Settings from "../src/app/settings/page";
import { DashboardShell } from "../src/components/dashboard-shell";

vi.mock("../src/components/hours-charts", () => ({ HoursCharts: () => null }));
vi.mock("../src/components/comparison-charts", () => ({ ComparisonChart: () => null }));
vi.mock("../src/components/total-hours-charts", () => ({ TotalHoursChart: () => null }));

afterEach(() => vi.unstubAllEnvs());

function checkPage(children: React.ReactNode, state: string) {
  const html = renderToStaticMarkup(<DashboardShell>{children}</DashboardShell>);
  expect(html.match(/data-source-state="[^"]+"/g)).toEqual([`data-source-state="${state}"`]);
  const footer = html.match(/<footer\b.*?<\/footer>/)?.[0];
  expect(footer).toContain(`>v${version}<`);
  expect(footer).toContain("ONLINE");
  expect(footer).toContain("DATA UNAVAILABLE");
  const header = html.match(/<header\b.*?<\/header>/)?.[0];
  expect(header).toBeDefined();
  expect(header).not.toMatch(/online|offline|data unavailable/i);
  expect(html).not.toContain("Data source available.");
  return html;
}

for (const [name, Page] of Object.entries({ Home, Hours, Saw, Total, Times, Early, Changes, Grinding })) {
  const render = (params = {}) => Page({ searchParams: Promise.resolve(params) });

  test(`${name} is online with successful reads including empty results`, async () => {
    checkPage(await render(), "available");
    checkPage(await render({ startDate: "2099-01-01" }), "available");
  });

  test(`${name} stays online with an invalid date`, async () => {
    const html = checkPage(await render({ startDate: "2026-02-30" }), "available");
    if (Page !== Home) expect(html).toContain('role="alert"');
  });

  test(`${name} reports missing data`, async () => {
    vi.stubEnv("SAW_DB_PATH", process.env.SAW_DB_PATH + ".missing");
    expect(checkPage(await render(), "unavailable")).toContain('role="alert"');
  });
}

test("settings declares no reads", () => {
  checkPage(<Settings />, "none");
});
