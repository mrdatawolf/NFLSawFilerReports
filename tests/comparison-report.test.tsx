import React from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import TimesPage from '../src/app/times-ran/page';
import EarlyPage from '../src/app/early-changes/page';
import { DashboardShell } from '../src/components/dashboard-shell';
vi.mock('../src/components/comparison-charts', () => ({ ComparisonChart: ({ points, kind }: { points: unknown[]; kind: string }) => <div data-kind={kind}>{JSON.stringify(points)}</div> }));
afterEach(() => vi.unstubAllEnvs());
for (const [route, Page, kinds] of [['/times-ran',TimesPage,['bubble','bar']],['/early-changes',EarlyPage,['early-average','early-total']]] as const) {
  test(`${route} renders real data, GET controls, validation and empty states`, async () => {
    vi.stubEnv('SAW_DB_PATH','Examples/app-db.sqlite3');
    const render = async (params = {}) => renderToStaticMarkup(await Page({ searchParams:Promise.resolve(params) }));
    const html = await render();
    expect(html).toContain(`action="${route}"`); expect(html).toContain('method="get"'); expect(html).not.toContain('disabled=""');
    expect(html).toContain('Times Changed Early'); expect(html).toContain('Total Hours Ran');
    for (const kind of kinds) expect(html).toContain(`data-kind="${kind}"`);
    for (const params of [{ saw:'missing' },{ benchman:'missing' },{ startDate:'2026-02-30' },{ startDate:'2026-02-01',endDate:'2026-01-01' }]) {
      const invalid = await render(params); expect(invalid).toContain('role="alert"'); expect(invalid).not.toContain('<table'); expect(invalid).not.toContain('data-kind');
    }
    const empty = await render({startDate:'2099-01-01'}); expect(empty).toContain('No valid runs'); expect(empty).not.toContain('data-kind');
  });
  test(`${route} safely handles unavailable data`, async () => {
    vi.stubEnv('SAW_DB_PATH','/tmp/task003-missing.sqlite3');
    const html = renderToStaticMarkup(await Page({searchParams:Promise.resolve({})}));
    expect(html).toContain('Data temporarily unavailable'); expect(html).not.toContain('/tmp/');
  });
}
test('navigation links both new routes', () => {
  const html = renderToStaticMarkup(<DashboardShell>Report</DashboardShell>);
  expect(html).toContain('href="/times-ran"'); expect(html).toContain('href="/early-changes"');
});
