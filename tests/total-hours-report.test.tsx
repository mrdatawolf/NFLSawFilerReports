import { DashboardShell } from "../src/components/dashboard-shell";
import React from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import Page from '../src/app/times-ran-vs-total-hours/page';
import HoursPage from '../src/app/hours-ran/page';
import type { SearchParams } from '../src/lib/reports/hours-ran';
import type { SawPoint } from '../src/lib/reports/early-changes';
import { reportCases } from './fixtures/expected';

const captured = vi.hoisted(() => new Map<string, SawPoint[]>());
vi.mock('../src/components/total-hours-charts', () => ({ TotalHoursChart: ({ points, kind }: { points: SawPoint[]; kind: string }) => {
  captured.set(kind, points); return <div data-chart={kind} />;
} }));
vi.mock('../src/components/hours-charts', () => ({ HoursCharts: () => <div /> }));
afterEach(() => { vi.unstubAllEnvs(); captured.clear(); });
const render = async (params: SearchParams = {}) => renderToStaticMarkup(await Page({ searchParams: Promise.resolve(params) }));

test('table and both chart datasets match fixture totals under each filter', async () => {
  for (const [params, expected] of reportCases) {
    captured.clear();
    const html = await render(params);
    const points = captured.get('bubble')!;
    expect(points).toEqual(captured.get('longest'));
    expect(points).toHaveLength(expected.length);
    const hoursHtml = renderToStaticMarkup(await HoursPage({ searchParams: Promise.resolve(params) }));
    for (const s of expected) {
      const point = points.find(p => p.sawId === s.sawId)!;
      expect(point).toMatchObject(s);
      expect(point).toMatchObject({ averageEarly:s.early/s.known, averageHours:s.hours/s.times, sawNumber:s.sawId.replace("saw-", "DEMO-") });
      expect(point.longest).toBeLessThanOrEqual(5);
      const label = renderToStaticMarkup(<>{point.sawNumber}</>);
      expect(html).toContain(`<td>${label}</td><td>${s.hours.toFixed(2)}</td><td>${point.early}</td><td>${s.times}</td>`);
      expect(hoursHtml).toContain(`>${label}</a></td><td>${s.times}</td><td>${s.hours.toFixed(2)}</td><td>${s.longest.toFixed(2)}</td>`);
    }
  }
});

test('GET controls, navigation, invalid selections, empty results and unavailable data', async () => {
  const html = await render();
  expect(html).toContain('action="/times-ran-vs-total-hours"');
  expect(html).toContain('method="get"');
  for (const name of ['saw', 'benchman', 'startDate', 'endDate']) expect(html).toContain(`name="${name}"`);
  expect(html).not.toContain('disabled=""');
  expect(html).toContain('<th>Saw Number</th><th>Total Hours Ran</th><th>Times Changed Early</th><th>Times Ran</th>');
  for (const params of [{ saw: 'missing' }, { benchman: 'missing' }, { startDate: '2026-02-30' }, { startDate: '2026-02-01', endDate: '2026-01-01' }]) {
    const invalid = await render(params);
    expect(invalid).toContain('role="alert"'); expect(invalid).not.toContain('<table'); expect(invalid).not.toContain('data-chart');
  }
  const empty = await render({ startDate: '2099-01-01' });
  expect(empty).toContain('No valid runs'); expect(empty).not.toContain('data-chart');
  expect(empty).toContain('<td>0.00</td><td>0</td><td>0</td>');
  vi.stubEnv('SAW_DB_PATH', '/tmp/task006-missing.sqlite3');
  const unavailable = await render();
  expect(unavailable).toContain('Data temporarily unavailable'); expect(unavailable).not.toContain('/tmp/');
  const nav = renderToStaticMarkup(<DashboardShell>Report</DashboardShell>);
  expect(nav).toContain('href="/times-ran-vs-total-hours"'); expect(nav).toContain('href="/times-ran"');
});
