import React from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import Page from '../src/app/side-grinding/page';
import { DashboardShell } from '../src/components/dashboard-shell';
import { getSideGrinding } from '../src/lib/data/side-grinding';
import { benchmanKey, parseTime } from '../src/lib/reports/hours-ran';
afterEach(() => vi.unstubAllEnvs());
const render = async (params = {}) => renderToStaticMarkup(await Page({searchParams:Promise.resolve(params)}));
test('all records, five columns, shared GET filters, filer explanation and navigation render', async () => {
  vi.stubEnv('SAW_DB_PATH','Examples/app-db.sqlite3');
  const html = await render();
  for (const label of ['createdAt','Saw','Left Clearance','Right Clearance','Kerf']) expect(html).toContain(`>${label}</th>`);
  expect(html.match(/<tr>/g)).toHaveLength(507);
  expect(html).not.toContain('<tfoot>'); expect(html).not.toContain('<svg');
  expect(html).toContain('method="get"'); expect(html).toContain('action="/side-grinding"');
  expect(html).toContain('href="/side-grinding">Reset filters');
  expect(html).toContain('Benchman filter uses the filer'); expect(html).not.toContain('disabled=""');
  expect(renderToStaticMarkup(<DashboardShell>Log</DashboardShell>)).toContain('href="/side-grinding"');
});
test('each and combined filter renders exactly the expected records and selected values', async () => {
  vi.stubEnv('SAW_DB_PATH','Examples/app-db.sqlite3');
  const data = await getSideGrinding(); if (!data.ok) throw Error('Source unavailable');
  const row = data.data.find(r=>r.filer.trim())!;
  const day = parseTime(row.createdAt)!.day!;
  for (const params of [{saw:row.sawId},{benchman:benchmanKey(row.filer)},{startDate:day,endDate:day},{saw:row.sawId,benchman:benchmanKey(row.filer),startDate:day,endDate:day}]) {
    const html = await render(params);
    const expected = data.data.filter(r=>(!params.saw || r.sawId===params.saw)&&(!params.benchman || benchmanKey(r.filer)===params.benchman)&&(!params.startDate || parseTime(r.createdAt)?.day===day));
    expect(html.match(/<tr>/g)).toHaveLength(expected.length+1);
    expect(html).not.toContain('role="alert"');
    if (params.saw) expect(html).toContain(`value="${params.saw}" selected=""`);
    if (params.benchman) expect(html).toContain(`value="${params.benchman}" selected=""`);
    if (params.startDate) expect(html).toContain(`value="${day}"`);
  }
});
test('invalid, empty and unavailable states are explicit and safe', async () => {
  vi.stubEnv('SAW_DB_PATH','Examples/app-db.sqlite3');
  for (const params of [{saw:'missing'},{benchman:'missing'},{startDate:'2026-02-30'},{startDate:'2026-02-01',endDate:'2026-01-01'}]) {
    const html = await render(params); expect(html).toContain('role="alert"'); expect(html).not.toContain('<table');
  }
  expect(await render({startDate:'2099-01-01'})).toContain('No side grinding records match');
  vi.stubEnv('SAW_DB_PATH','/tmp/task005-does-not-exist.sqlite3');
  const html = await render(); expect(html).toContain('Data temporarily unavailable'); expect(html).not.toContain('/tmp/'); expect(html).not.toContain('<table');
});
