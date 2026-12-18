import { afterEach, expect, test, vi } from 'vitest';
import Database from 'better-sqlite3';
import { getDetailChanges, getStaffNames } from '../src/lib/data/saw-changes';
import { buildDetailLog, parseDeviation, resolveFullName, staffIndex, UNKNOWN_NAME, type DetailChange } from '../src/lib/reports/saw-changes';
const filters = { saw: '', benchman: '', startDate: '', endDate: '' };
afterEach(() => vi.unstubAllEnvs());
test('complete decimals include observed signed, padded, comma and whitespace shapes', () => {
  for (const [raw, expected] of [['.015',.015],['.1',.1],['+.020',.02],['-.200',-.2],['-0.0300',-.03],[',025',.025],[' .040',.04],['0.0100',.01],['045',45],['100',100],['150',150],['.0245',.0245],['.000',0]] as const) expect(parseDeviation(raw)).toBe(expected);
});
test('blank and all observed malformed shapes are excluded without prefix parsing', () => {
  for (const value of [null,'','  ','+/100','.','..030','..055','.ooo','Snake','.150+','.050+','.300+','.4"',"'025",'1,2,3','1.2,3','1e3','Infinity','0x10','1 000']) expect(parseDeviation(value)).toBeNull();
});
test('names use benchman before fitter, preserve unmatched/collisions and never attribute vertical rows', () => {
  const users = staffIndex([{initials:' ab ',fullName:'Alice'}, {initials:'CD',fullName:'Chris'}, {initials:'kd',fullName:'One'}, {initials:'KD',fullName:'Two'}]);
  const row = {source:'horizontal' as const,benchman:' aB ',fitter:'CD'};
  expect(resolveFullName(row,users)).toBe('Alice');
  expect(resolveFullName({...row,benchman:''},users)).toBe('Chris');
  expect(resolveFullName({...row,benchman:'ZZ'},users)).toBe('ZZ (unmatched / not recorded)');
  expect(resolveFullName({...row,benchman:'kd'},users)).toBe('kd (ambiguous initials)');
  expect(resolveFullName({...row,benchman:'',fitter:'select-one'},users)).toBe('select-one (unmatched / not recorded)');
  expect(resolveFullName({...row,benchman:'',fitter:''},users)).toBe(UNKNOWN_NAME);
  expect(resolveFullName({...row,source:'vertical'},users)).toBe(UNKNOWN_NAME);
});
test('union and join preserve every actual row and field; totals independently match decimal arithmetic', async () => {
  vi.stubEnv('SAW_DB_PATH','Examples/app-db.sqlite3');
  const changes = await getDetailChanges(), users = await getStaffNames();
  expect(changes.ok && users.ok).toBe(true); if (!changes.ok || !users.ok) return;
  const db = new Database('Examples/app-db.sqlite3',{readonly:true,fileMustExist:true});
  try {
    for (const [source,table] of [['horizontal','SawChangeHorizontal'],['vertical','SawChangeVertical']] as const) {
      const expected = db.prepare(`SELECT e.*, COALESCE(c.name,e.commentName) AS commentLabel,c.description AS commentDescription FROM ${table} e LEFT JOIN Comment c ON e.commentId=c.id`).all() as Record<string,unknown>[];
      const actual = changes.data.filter(r=>r.source===source);
      expect(actual.length).toBe(expected.length);
      const byId = new Map(actual.map(r=>[r.formId,r]));
      for (const row of expected) expect(byId.get(row.formId as string)).toMatchObject({...row,...(source==='vertical'?{benchman:null,fitter:null}:{})});
    }
    const report = buildDetailLog(changes.data,users.data,filters);
    expect(report.rows).toHaveLength(17999);
    let units = 0, blank = 0, invalid = 0;
    for (const row of changes.data) {
      const raw = row.deviation.trim();
      if (!raw) { blank++; continue; }
      if (!/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(raw)) { invalid++; continue; }
      units += Math.round(Number(raw.replace(',','.'))*10000);
    }
    expect(report.total).toBeCloseTo(units/10000,8); expect(report.blank).toBe(blank); expect(report.invalid).toBe(invalid);
    expect(report.rows.some(r=>r.timeOn==='Invalid Date')).toBe(true);
    expect(users.data.filter(u=>u.initials.trim().toUpperCase()==='KD')).toHaveLength(2);
    for (const selection of [{saw:changes.data[0].sawId},{benchman:'name:DM'},{benchman:'unknown:'},{startDate:'2023-01-01',endDate:'2023-01-01'},{saw:changes.data[0].sawId,benchman:'unknown:',startDate:'2022-01-01',endDate:'2026-12-31'}]) {
      const f={...filters,...selection}; const result=buildDetailLog(changes.data,users.data,f);
      const expected=changes.data.filter(r=>(!f.saw||r.sawId===f.saw)&&(!f.benchman||(r.benchman?.trim()?`name:${r.benchman.trim().toUpperCase()}`:'unknown:')===f.benchman)&&(!f.startDate||new Date(r.createdAt!).toISOString().slice(0,10)>=f.startDate)&&(!f.endDate||new Date(r.createdAt!).toISOString().slice(0,10)<=f.endDate));
      expect(result.rows).toHaveLength(expected.length); expect(result.total).toBeCloseTo(expected.reduce((n,r)=>n+(parseDeviation(r.deviation)||0),0),8);
    }
    console.log(JSON.stringify({rows:report.rows.length,total:report.total,blank:report.blank,invalid:report.invalid,undated:report.undated}));
  } finally { db.close(); }
});
test('invalid times retain rows; undated inclusion and sum cover all filtered rows', () => {
  const base={source:'horizontal',formId:'a',sawId:'s',benchman:'DM',fitter:'',createdAt:'1/1/2023',timeOn:'Invalid Date',deviation:'.015'} as DetailChange;
  const rows=[base,{...base,formId:'b',deviation:'bad'},{...base,formId:'c',deviation:'',createdAt:null}];
  expect(buildDetailLog(rows,[],filters)).toMatchObject({total:.015,blank:1,invalid:1,undated:1});
  expect(buildDetailLog(rows,[],{...filters,startDate:'2023-01-01',endDate:'2023-01-01'}).rows).toHaveLength(2);
  expect(buildDetailLog(rows,[],{...filters,saw:'missing'})).toMatchObject({rows:[],total:0});
});
