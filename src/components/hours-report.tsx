import { SourceState } from './source-state';
import Link from 'next/link';
import { getSaws } from '../lib/data/queries';
import { getHoursChanges } from '../lib/data/hours-ran';
import { aggregate, benchmanKey, readFilters, UNKNOWN_BENCHMAN, type SearchParams } from '../lib/reports/hours-ran';
import { DataStatus } from './data-status';
import { ReportFilters } from './report-filters';
import { HoursCharts } from './hours-charts';
export async function HoursReportPage({ params, singleSaw = false }: { params: SearchParams; singleSaw?: boolean }) {
  const [saws, changes] = await Promise.all([getSaws(), getHoursChanges()]);
  const title = <>
    <SourceState results={[saws, changes]} />
    <h1># Hours Ran - {singleSaw ? 'Saw' : 'All Saws'}</h1>
  </>;
  if (!saws.ok) return <>{title}<DataStatus result={saws} /></>;
  if (!changes.ok) return <>{title}<DataStatus result={changes} /></>;
  const { filters, error } = readFilters(params, singleSaw ? saws.data[0]?.id : '');
  const benchmen = [...new Set(changes.data.map(r=>benchmanKey(r.benchman)))].sort().map(value=>({ value, label: value === UNKNOWN_BENCHMAN ? 'Unknown / not recorded' : value.slice(5) }));
  const invalid = error || (filters.saw && !saws.data.some(s=>s.id === filters.saw) ? 'Select a known saw.' : '') ||
    (filters.benchman && !benchmen.some(b=>b.value === filters.benchman) ? 'Select a known benchman.' : '');
  const report = aggregate(changes.data, filters);
  const summaries = saws.data.filter(s=>(!filters.saw || s.id === filters.saw)).map(s=>({ ...s, ...(report.summaries.find(r=>r.sawId === s.id) || { times: 0, hours: 0, longest: 0 }) }));
  return <>{title}<ReportFilters options={{ saws: saws.data.map(s=>({ value: s.id, label: s.sawNumber })), benchmen, filters, singleSaw, action: singleSaw ? '/hours-ran/saw' : '/hours-ran' }} />
    {invalid ? <p role="alert" className="data-status unavailable">{invalid}</p> : <>
      <p className="quality-note" role="status">Excluded {report.excluded} records with invalid run times in this range; {report.undated} records have no valid createdAt date in the selected saw/benchman scope and cannot be date-filtered.</p>
      <details className="calculation-note"><summary>How hours and filters are calculated</summary><p>One valid horizontal or vertical change is one run, including zero-hour runs. Hours are elapsed mill wall-clock time; clock-only overnight runs roll to the next day. Dated runs with an end before their start, mixed dated/clock-only pairs, invalid dates, and missing createdAt dates are excluded. Date filters use createdAt; charts group by Date On. Average hours are daily hours divided by daily runs. Benchman initials are trimmed and uppercased; vertical changes are Unknown / not recorded. Each run contributes at most 5 hours (300 minutes) before aggregation; capped runs still count.</p></details>
      {!report.trends.length && <p className="data-status">No valid runs match these filters.</p>}
      <div className="report-grid"><section className="summary-panel" aria-label="Saw summary"><div className="table-scroll"><table>
        <thead><tr><th>Saw Number</th><th>Total Times Ran</th><th>Total Hours Ran</th><th>Longest Hours Ran</th></tr></thead>
        <tbody>{summaries.map(s=><tr key={s.id}><td><Link href={`/hours-ran/saw?${new URLSearchParams({ ...filters, saw: s.id })}`}>{s.sawNumber}</Link></td><td>{s.times}</td><td>{s.hours.toFixed(2)}</td><td>{s.longest.toFixed(2)}</td></tr>)}</tbody>
      </table></div></section>{report.trends.length > 0 && <HoursCharts trends={report.trends} singleSaw={singleSaw} />}</div>
    </>}</>;
}
