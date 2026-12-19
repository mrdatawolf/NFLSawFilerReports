import { reportCases } from './fixtures/expected';
import Database from 'better-sqlite3';
import { expect, test } from 'vitest';
import { getEarlyChanges } from '../src/lib/data/early-changes';
import { aggregateEarly, type EarlyChange } from '../src/lib/reports/early-changes';
import { aggregate } from '../src/lib/reports/hours-ran';
const filters = { saw: '', benchman: '', startDate: '', endDate: '' };
test('fixture flags match independent read-only SQL', async () => {
  const result = await getEarlyChanges();
  if (!result.ok) throw Error('unavailable');
  expect(result.data).toHaveLength(11);
  const report = aggregateEarly(result.data, filters);
  const db = new Database(process.env.SAW_DB_PATH!, { readonly: true, fileMustExist: true });
  try {
    const raw = db.prepare(`SELECT sawId, timeOn, timeOff, createdAt, benchman, changedEarly FROM SawChangeHorizontal
      UNION ALL SELECT sawId, timeOn, timeOff, createdAt, NULL AS benchman, changedEarly FROM SawChangeVertical`).all() as (Omit<EarlyChange,'changedEarly'> & { changedEarly: number | null })[];
    expect(result.data).toEqual(raw.map(r => ({ ...r, changedEarly: r.changedEarly === null ? null : r.changedEarly !== 0 })));
  } finally { db.close(); }
  expect(report.summaries.reduce((n,s) => n+s.times,0)).toBe(9);
  expect(report.summaries.reduce((n,s) => n+s.hours,0)).toBe(27);
});

test('hours and early summaries match fixture totals under each filter', async () => {
  const result = await getEarlyChanges();
  if (!result.ok) throw Error('unavailable');
  for (const [params, expected] of reportCases) {
    const f = { ...filters, ...params };
    const actual = aggregateEarly(result.data, f);
    const hours = aggregate(result.data, f);
    expect(actual.summaries).toHaveLength(expected.length);
    expect(hours.summaries).toHaveLength(expected.length);
    for (const { early, known, ...run } of expected) {
      expect(hours.summaries).toContainEqual(run);
      expect(actual.summaries).toContainEqual({ ...run, early, known,
        averageEarly: early / known, averageHours: run.hours / run.times });
    }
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
