import { SourceState } from './source-state';
import { getSaws } from '../lib/data/queries';
import { getEarlyChanges } from '../lib/data/early-changes';
import { aggregateEarly, type SawPoint } from '../lib/reports/early-changes';
import { benchmanKey, readFilters, UNKNOWN_BENCHMAN, type SearchParams } from '../lib/reports/hours-ran';
import { DataStatus } from './data-status';
import { ReportFilters } from './report-filters';
import { TotalHoursChart } from './total-hours-charts';

export async function TotalHoursReportPage({ params }: { params: SearchParams }) {
  const [saws, changes] = await Promise.all([getSaws(), getEarlyChanges()]);
  const title = <>
    <SourceState results={[saws, changes]} />
    <h1>Times Ran vs Total Hours</h1>
  </>;
  if (!saws.ok) return <>{title}<DataStatus result={saws} /></>;
  if (!changes.ok) return <>{title}<DataStatus result={changes} /></>;
  const { filters, error } = readFilters(params);
  const benchmen = [...new Set(changes.data.map(r => benchmanKey(r.benchman)))].sort().map(value => ({ value, label: value === UNKNOWN_BENCHMAN ? 'Unknown / not recorded' : value.slice(5) }));
  const invalid = error || (filters.saw && !saws.data.some(s => s.id === filters.saw) ? 'Select a known saw.' : '') ||
    (filters.benchman && !benchmen.some(b => b.value === filters.benchman) ? 'Select a known benchman.' : '');
  const report = aggregateEarly(changes.data, filters);
  const bySaw = new Map(report.summaries.map(s => [s.sawId, s]));
  const summaries: SawPoint[] = saws.data.filter(s => !filters.saw || s.id === filters.saw).map(s => ({ sawId: s.id, sawNumber: s.sawNumber,
    times: 0, hours: 0, longest: 0, early: 0, known: 0, averageEarly: null, averageHours: 0, ...bySaw.get(s.id) }));
  const points = summaries.filter(s => s.times > 0);
  return <>{title}<ReportFilters options={{ saws: saws.data.map(s => ({ value: s.id, label: s.sawNumber })), benchmen, filters, action: '/times-ran-vs-total-hours' }} />
    {invalid ? <p role="alert" className="data-status unavailable">{invalid}</p> : <>
      <p className="quality-note" role="status">Excluded {report.excluded} records with invalid run times in this range; {report.undated} records have no valid createdAt date in the selected saw/benchman scope and cannot be date-filtered.</p>
      <details className="calculation-note"><summary>How these comparisons are calculated</summary><p>Each valid change is one run, including zero-hour runs. Hours use the existing elapsed-time rule capped at 5 hours (300 minutes) per run. Date filters use createdAt, inclusively. Benchmen are trimmed and uppercased; vertical changes are Unknown / not recorded. Times Changed Early counts true flags on valid runs. Avg Times Changed Early is true flags divided by known (true or false) flags; null flags are unknown, not false. Bubble height is total hours, not average hours. Longest Saw Ran is the maximum capped single-run duration for each saw. Saws without valid runs remain in the summary with zeros and are omitted from charts.</p></details>
      {!points.length && <p className="data-status">No valid runs match these filters.</p>}
      {points.length > 0 && <TotalHoursChart points={points} kind="bubble" />}
      <div className="report-grid"><section className="summary-panel" aria-label="Saw summary"><div className="table-scroll"><table>
        <thead><tr><th>Saw Number</th><th>Total Hours Ran</th><th>Times Changed Early</th><th>Times Ran</th></tr></thead>
        <tbody>{summaries.map(s => <tr key={s.sawId}><td>{s.sawNumber}</td><td>{s.hours.toFixed(2)}</td><td>{s.early}</td><td>{s.times}</td></tr>)}</tbody>
      </table></div></section>{points.length > 0 && <TotalHoursChart points={points} kind="longest" />}</div>
    </>}
  </>;
}
