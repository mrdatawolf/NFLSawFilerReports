import Database from 'better-sqlite3';
import { afterEach, expect, test, vi } from 'vitest';
import { getEarlyChanges } from '../src/lib/data/early-changes';
import { aggregateEarly, type EarlyChange } from '../src/lib/reports/early-changes';
import { aggregate, deriveRun } from '../src/lib/reports/hours-ran';
const filters = { saw: '', benchman: '', startDate: '', endDate: '' };
afterEach(() => vi.unstubAllEnvs());
test('example flags match independent read-only SQL counts and averages per saw', async () => {
  vi.stubEnv('SAW_DB_PATH', 'Examples/app-db.sqlite3');
  const result = await getEarlyChanges();
  if (!result.ok) throw Error('unavailable');
  expect(result.data).toHaveLength(17999);
  const report = aggregateEarly(result.data, filters);
  const db = new Database('Examples/app-db.sqlite3', { readonly: true, fileMustExist: true });
  try {
    const raw = db.prepare(`SELECT sawId, timeOn, timeOff, createdAt, benchman, changedEarly FROM SawChangeHorizontal
      UNION ALL SELECT sawId, timeOn, timeOff, createdAt, NULL AS benchman, changedEarly FROM SawChangeVertical`).all() as (Omit<EarlyChange,'changedEarly'> & { changedEarly: number | null })[];
    expect(result.data).toEqual(raw.map(r => ({ ...r, changedEarly: r.changedEarly === null ? null : r.changedEarly !== 0 })));
    // SQL oracle counts all source flags; remove invalid runs under the already tested shared rule.
    const expected = db.prepare(`SELECT sawId, SUM(CASE WHEN changedEarly != 0 THEN 1 ELSE 0 END) AS early, COUNT(changedEarly) AS known FROM
      (SELECT sawId, changedEarly FROM SawChangeHorizontal UNION ALL SELECT sawId, changedEarly FROM SawChangeVertical) GROUP BY sawId`).all() as { sawId: string; early: number; known: number }[];
    for (const r of raw.filter(r => !deriveRun(r))) {
      const s = expected.find(s => s.sawId === r.sawId)!;
      if (r.changedEarly !== null) s.known--;
      if (r.changedEarly) s.early--;
    }
    for (const s of report.summaries) {
      const e = expected.find(e => e.sawId === s.sawId)!;
      expect(s.early).toBe(e.early); expect(s.known).toBe(e.known);
      expect(s.averageEarly).toBe(e.known ? e.early / e.known : null);
    }
  } finally { db.close(); }
  expect(report.summaries.reduce((n,s) => n+s.times,0)).toBe(17998);
  expect(report.summaries.reduce((n,s) => n+s.hours,0)).toBeCloseTo(69655.15000000007);
  console.log('Early report:', JSON.stringify({ saws: report.summaries.length, early: report.summaries.reduce((n,s)=>n+s.early,0), known: report.summaries.reduce((n,s)=>n+s.known,0), averageHours: report.averageHours }));
});
test('example combined filters retain identical hours/times and aggregate only selected flags', async () => {
  vi.stubEnv('SAW_DB_PATH', 'Examples/app-db.sqlite3');
  const result = await getEarlyChanges(); if (!result.ok) throw Error('unavailable');
  const run = result.data.map(deriveRun).find(r => r && r.benchman !== 'unknown:')!;
  for (const f of [filters, { ...filters, saw: run.sawId }, { ...filters, benchman: run.benchman }, { ...filters, startDate: run.createdDay, endDate: run.createdDay }, { saw: run.sawId, benchman: run.benchman, startDate: run.createdDay, endDate: run.createdDay }]) {
    const actual = aggregateEarly(result.data, f), hours = aggregate(result.data, f);
    expect(actual.summaries.map(({ sawId,times,hours,longest })=>({ sawId,times,hours,longest }))).toEqual(hours.summaries);
    const selected = result.data.filter(r => { const v = deriveRun(r); return v && (!f.saw || v.sawId === f.saw) && (!f.benchman || v.benchman === f.benchman) && (!f.startDate || v.createdDay >= f.startDate) && (!f.endDate || v.createdDay <= f.endDate); });
    expect(actual.summaries.reduce((n,s)=>n+s.early,0)).toBe(selected.filter(r=>r.changedEarly === true).length);
    expect(actual.summaries.reduce((n,s)=>n+s.known,0)).toBe(selected.filter(r=>r.changedEarly !== null).length);
  }
});
test('nulls, false flags, invalid runs, zero hours, cap and empty averages', () => {
  const base: EarlyChange = { sawId:'a', benchman:null, createdAt:'1/1/2026', timeOn:'1:00 AM', timeOff:'1:00 PM', changedEarly:true };
  const report = aggregateEarly([base, { ...base, changedEarly:false, timeOff:'1:00 AM' }, { ...base, changedEarly:null }, { ...base, timeOn:'Invalid Date' }, { ...base, createdAt:null }, { ...base, sawId:'b', changedEarly:null }], filters);
  expect(report.summaries[0]).toMatchObject({ times:3, hours:10, longest:5, early:1, known:2, averageEarly:0.5, averageHours:10/3 });
  expect(report.summaries[1].averageEarly).toBeNull();
  expect(report).toMatchObject({ excluded:1, undated:1, averageHours:3.75 });
  expect(aggregateEarly([], filters)).toMatchObject({ summaries:[], averageHours:null });
});
