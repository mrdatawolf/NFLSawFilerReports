import { afterEach, expect, test, vi } from 'vitest';
import Database from 'better-sqlite3';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { getSideGrinding } from '../src/lib/data/side-grinding';
import { filterSideGrinding, type SideGrindingRow } from '../src/lib/reports/side-grinding';
const filters = { saw: '', benchman: '', startDate: '', endDate: '' };
afterEach(() => vi.unstubAllEnvs());
test('query retains every source record, joined saw and verbatim measurements without changing example', async () => {
  vi.stubEnv('SAW_DB_PATH', 'Examples/app-db.sqlite3');
  const hash = () => createHash('sha256').update(readFileSync('Examples/app-db.sqlite3')).digest('hex');
  const before = hash();
  const db = new Database('Examples/app-db.sqlite3', { readonly: true, fileMustExist: true });
  try {
    const schema = db.prepare('PRAGMA table_info(SideGrinding)').all() as {name: string}[];
    expect(schema.map(c => c.name)).toContain('filer');
    expect(schema.map(c => c.name)).not.toContain('benchman');
    const result = await getSideGrinding();
    expect(result.ok).toBe(true); if (!result.ok) throw Error('Source unavailable');
    const source = db.prepare('SELECT * FROM SideGrinding').all() as SideGrindingRow[];
    const saws = db.prepare('SELECT id, sawNumber FROM Saw').all() as {id: string; sawNumber: string}[];
    const numbers = new Map(saws.map(s => [s.id, s.sawNumber]));
    expect(result.data).toHaveLength(506);
    expect(result.data).toEqual(source.map(r => ({formId:r.formId,sawId:r.sawId,createdAt:r.createdAt,filer:r.filer,sideClearanceLeft:r.sideClearanceLeft,sideClearanceRight:r.sideClearanceRight,kerf:r.kerf,sawNumber:numbers.get(r.sawId) ?? null})));
    const chosen = source.find(r => r.filer.trim())!;
    const day = new Date(chosen.createdAt).toISOString().slice(0,10);
    for (const selection of [{saw:chosen.sawId},{benchman:`name:${chosen.filer.trim().toUpperCase()}`},{startDate:day,endDate:day},{saw:chosen.sawId,benchman:`name:${chosen.filer.trim().toUpperCase()}`,startDate:day,endDate:day}]) {
      const f = {...filters,...selection};
      const expected = source.filter(r => (!f.saw || r.sawId===f.saw) && (!f.benchman || (r.filer.trim()?`name:${r.filer.trim().toUpperCase()}`:'unknown:')===f.benchman) && (!f.startDate || new Date(r.createdAt).toISOString().slice(0,10)>=f.startDate) && (!f.endDate || new Date(r.createdAt).toISOString().slice(0,10)<=f.endDate));
      const actual = filterSideGrinding(result.data,f);
      expect(actual.map(r=>r.formId).sort()).toEqual(expected.map(r=>r.formId).sort());
      expect(actual.length).toBeGreaterThan(0); expect(actual.length).toBeLessThan(506);
    }
  } finally { db.close(); }
  expect(hash()).toBe(before);
});
test('inclusive ranges, filer normalization, blanks, invalid dates and duplicate events preserve text', () => {
  const base: SideGrindingRow = {formId:'a',sawId:'s',sawNumber:null,createdAt:'1/2/2024, 11:59:59 PM',filer:' ab ',sideClearanceLeft:' .030 ',sideClearanceRight:'bad',kerf:''};
  const records = [base, {...base}, {...base,formId:'b',filer:'',createdAt:'Invalid Date'}, {...base,formId:'c',createdAt:'1/3/2024'}];
  expect(filterSideGrinding(records,filters)).toHaveLength(4);
  expect(filterSideGrinding(records,{...filters,startDate:'2024-01-02',endDate:'2024-01-02'})).toEqual([{...base,day:'2024-01-02'},{...base,day:'2024-01-02'}]);
  expect(filterSideGrinding(records,{...filters,benchman:'name:AB'})).toHaveLength(3);
  expect(filterSideGrinding(records,{...filters,benchman:'unknown:'})).toHaveLength(1);
  expect(filterSideGrinding(records,{...filters,startDate:'2024-01-03'})).toHaveLength(1);
  expect(filterSideGrinding(records,{...filters,endDate:'2024-01-02'})).toHaveLength(2);
  expect(filterSideGrinding(records,{...filters,saw:'missing'})).toEqual([]);
});
