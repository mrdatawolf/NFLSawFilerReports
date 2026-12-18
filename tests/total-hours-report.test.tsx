import React from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import Page from '../src/app/times-ran-vs-total-hours/page';
import HoursPage from '../src/app/hours-ran/page';
import { getHoursChanges } from '../src/lib/data/hours-ran';
import { getEarlyChanges } from '../src/lib/data/early-changes';
import { getSaws } from '../src/lib/data/queries';
import { aggregate, benchmanKey, deriveRun, readFilters, type SearchParams } from '../src/lib/reports/hours-ran';
import { aggregateEarly, type SawPoint } from '../src/lib/reports/early-changes';
import { DashboardShell } from '../src/components/dashboard-shell';
const captured = vi.hoisted(() => new Map<string, SawPoint[]>());
vi.mock('../src/components/total-hours-charts', () => ({ TotalHoursChart: ({ points, kind }: { points: SawPoint[]; kind: string }) => {
  captured.set(kind, points); return <div data-chart={kind} />;
} }));
vi.mock('../src/components/hours-charts', () => ({ HoursCharts: () => <div /> }));
afterEach(() => { vi.unstubAllEnvs(); captured.clear(); });
const render = async (params: SearchParams = {}) => renderToStaticMarkup(await Page({ searchParams: Promise.resolve(params) }));

test('real table and both chart datasets exactly match shared hours and early aggregates under each filter', async () => {
  vi.stubEnv('SAW_DB_PATH', 'Examples/app-db.sqlite3');
  const [changes, early, saws] = await Promise.all([getHoursChanges(), getEarlyChanges(), getSaws()]);
  if (!changes.ok || !early.ok || !saws.ok) throw new Error('Example unavailable');
  const sample = changes.data.find(r => r.benchman?.trim() && deriveRun(r))!;
  const day = deriveRun(sample)!.createdDay;
  const cases: SearchParams[] = [{}, { saw: sample.sawId }, { benchman: benchmanKey(sample.benchman) },
    { startDate: day, endDate: day },
    { saw: sample.sawId, benchman: benchmanKey(sample.benchman), startDate: day, endDate: day }];
  for (const params of cases) {
    captured.clear();
    const html = await render(params);
    const filters = readFilters(params).filters;
    const expected = aggregate(changes.data, filters).summaries;
    expect(expected.length).toBeGreaterThan(0);
    const expectedEarly = aggregateEarly(early.data, filters).summaries;
    const points = captured.get('bubble')!;
    expect(points).toEqual(captured.get('longest'));
    expect(points).toHaveLength(expected.length);
    const hoursHtml = renderToStaticMarkup(await HoursPage({ searchParams: Promise.resolve(params) }));
    for (const s of expected) {
      const point = points.find(p => p.sawId === s.sawId)!;
      expect(point).toMatchObject(s);
      expect(point).toMatchObject(expectedEarly.find(p => p.sawId === s.sawId)!);
      expect(point.longest).toBeLessThanOrEqual(5);
      const label = renderToStaticMarkup(<>{point.sawNumber}</>);
      expect(html).toContain(`<td>${label}</td><td>${s.hours.toFixed(2)}</td><td>${point.early}</td><td>${s.times}</td>`);
      expect(hoursHtml).toContain(`>${label}</a></td><td>${s.times}</td><td>${s.hours.toFixed(2)}</td><td>${s.longest.toFixed(2)}</td>`);
    }
  }
});

test('GET controls, navigation, invalid selections, empty results and unavailable data', async () => {
  vi.stubEnv('SAW_DB_PATH', 'Examples/app-db.sqlite3');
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
