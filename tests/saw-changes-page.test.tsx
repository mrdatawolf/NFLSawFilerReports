import React from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import Page from '../src/app/saw-changes/page';
import { DashboardShell } from '../src/components/dashboard-shell';
import { getDetailChanges } from '../src/lib/data/saw-changes';
afterEach(()=>vi.unstubAllEnvs());
const render = async (params = {}) => renderToStaticMarkup(await Page({searchParams:Promise.resolve(params)}));
test('renders every event, requested columns, total, GET filters and navigation',async()=>{
  vi.stubEnv('SAW_DB_PATH','Examples/app-db.sqlite3');
  const start=performance.now(); const html=await render();
  for(const column of ['Date','Saw Number','Date Time On','Date Time Off','Comment','extraComment','deviation','fullName']) expect(html).toContain(`>${column}</th>`);
  expect(html.match(/<tr>/g)).toHaveLength(18001);
  expect(html).toContain('<tfoot>'); expect(html).toContain('933.2345'); expect(html).toContain('Invalid Date'); expect(html).toContain('Unknown / not recorded');
  expect(html).toContain('method="get"'); expect(html).toContain('action="/saw-changes"'); expect(html).not.toContain('disabled=""');
  expect(renderToStaticMarkup(<DashboardShell>Log</DashboardShell>)).toContain('href="/saw-changes"');
  console.log(`Full log server render: ${Math.round(performance.now()-start)} ms; ${Buffer.byteLength(html)} bytes`);
  const changes=await getDetailChanges(); if(!changes.ok) throw Error('source unavailable');
  const saw=changes.data[0].sawId;
  for(const params of [{saw},{benchman:'name:DM'},{startDate:'2023-01-01',endDate:'2023-01-01'},{saw,benchman:'unknown:',startDate:'2022-01-01',endDate:'2026-12-31'}]) {
    const filtered=await render(params); expect(filtered).not.toContain('role="alert"'); expect(filtered.match(/<tr>/g)!.length).toBeLessThan(18001); expect(filtered).toContain('<tfoot>');
  }
});
test('invalid and empty filters have explicit states',async()=>{
  vi.stubEnv('SAW_DB_PATH','Examples/app-db.sqlite3');
  for(const params of [{saw:'missing'},{benchman:'missing'},{startDate:'2026-02-30'},{startDate:'2026-02-01',endDate:'2026-01-01'}]) {
    const html=await render(params); expect(html).toContain('role="alert"'); expect(html).not.toContain('<table');
  }
  const empty=await render({startDate:'2099-01-01'}); expect(empty).toContain('No saw changes match'); expect(empty).toContain('>0.00</td>');
});
test('unavailable source produces safe message',async()=>{
  vi.stubEnv('SAW_DB_PATH','/tmp/task004-does-not-exist.sqlite3');
  const html=await render(); expect(html).toContain('Data temporarily unavailable'); expect(html).not.toContain('/tmp/'); expect(html).not.toContain('<table');
});
