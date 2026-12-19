import React from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { getHoursChanges } from '../src/lib/data/hours-ran';
import { aggregate, parseTime } from '../src/lib/reports/hours-ran';
import { HoursReportPage } from '../src/components/hours-report';
vi.mock('../src/components/hours-charts',()=>({HoursCharts:()=> <div>Trend charts</div>}));
afterEach(()=>vi.unstubAllEnvs());
test('every observed source format parses except null and Invalid Date; aggregates remain finite',async()=>{
 const result=await getHoursChanges();if(!result.ok)throw Error('unavailable');
 expect(result.data).toHaveLength(11);
 for(const row of result.data)for(const value of [row.timeOn,row.timeOff,row.createdAt]) {
   if(value === null || value === 'Invalid Date') expect(parseTime(value)).toBeNull(); else expect(parseTime(value)).not.toBeNull();
 }
 const report=aggregate(result.data,{saw:'',benchman:'',startDate:'',endDate:''});
 expect(report).toMatchObject({excluded:1,undated:1});
 expect(report.trends).toHaveLength(5);
 expect(report.excluded).toBeGreaterThan(0);expect(report.trends.every(d=>Number.isFinite(d.hours))).toBe(true);
});
test('actual pages render enabled filters, selected saw, empty state and validation errors',async()=>{
 const all=renderToStaticMarkup(await HoursReportPage({params:{}}));
 expect(all).toContain('Longest Hours Ran');expect(all).toContain('method="get"');expect(all).not.toContain('disabled=""');
 const single=renderToStaticMarkup(await HoursReportPage({params:{},singleSaw:true}));
 expect(single).toContain('# Hours Ran - Saw');expect(single).not.toContain('All saws</option>');
 const empty=renderToStaticMarkup(await HoursReportPage({params:{startDate:'2099-01-01'}}));expect(empty).toContain('No valid runs');
 const invalid=renderToStaticMarkup(await HoursReportPage({params:{saw:'missing'}}));expect(invalid).toContain('Select a known saw');expect(invalid).not.toContain('<table');
});
test('report surfaces unavailable source without exposing private path',async()=>{
 vi.stubEnv('SAW_DB_PATH','/tmp/task002-nonexistent.sqlite3');
 for(const singleSaw of [false,true]){
 const html=renderToStaticMarkup(await HoursReportPage({params:{},singleSaw}));
 expect(html).toContain('Data temporarily unavailable');expect(html).not.toContain('/tmp/');
 }
});
