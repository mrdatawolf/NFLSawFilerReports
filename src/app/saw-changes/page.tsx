import { SourceState } from '../../components/source-state';
import { getSaws } from '../../lib/data/queries';
import { getDetailChanges, getStaffNames } from '../../lib/data/saw-changes';
import { buildDetailLog } from '../../lib/reports/saw-changes';
import { benchmanKey, readFilters, UNKNOWN_BENCHMAN, type SearchParams } from '../../lib/reports/hours-ran';
import { DataStatus } from '../../components/data-status';
import { ReportFilters } from '../../components/report-filters';
import styles from './page.module.css';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export default async function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const [saws, changes, users] = await Promise.all([getSaws(), getDetailChanges(), getStaffNames()]);
  const title = <>
    <SourceState results={[saws, changes, users]} />
    <h1>Saw Changes</h1>
  </>;
  if (!saws.ok) return <>{title}<DataStatus result={saws} /></>;
  if (!changes.ok) return <>{title}<DataStatus result={changes} /></>;
  if (!users.ok) return <>{title}<DataStatus result={users} /></>;
  const { filters, error } = readFilters(params);
  const benchmen = [...new Set(changes.data.map(row => benchmanKey(row.benchman)))].sort().map(value => ({ value, label: value === UNKNOWN_BENCHMAN ? 'Unknown / not recorded' : value.slice(5) }));
  const invalid = error || (filters.saw && !saws.data.some(s => s.id === filters.saw) ? 'Select a known saw.' : '') ||
    (filters.benchman && !benchmen.some(b => b.value === filters.benchman) ? 'Select a known benchman.' : '');
  const numbers = new Map(saws.data.map(s => [s.id, s.sawNumber]));
  const report = invalid ? null : buildDetailLog(changes.data, users.data, filters);
  return <>{title}<ReportFilters options={{ saws: saws.data.map(s => ({ value: s.id, label: s.sawNumber })), benchmen, filters, action: '/saw-changes' }} />
    {invalid ? <p role="alert" className="data-status unavailable">{invalid}</p> : report && <>
      <p className="quality-note" role="status">{report.rows.length} saw changes. Deviation total excludes {report.blank} blank and {report.invalid} non-numeric values. {report.undated} records in the selected saw/benchman scope have no valid createdAt date; included only when both date filters are blank.</p>
      <details className="calculation-note"><summary>How this log is calculated</summary><p>Date is the createdAt calendar date. Original on/off times and deviation text are retained, including invalid values. The total sums all filtered rows, accepting complete signed decimals with a period or comma decimal separator; quotes, trailing signs and other malformed values are excluded. Values such as 100 and 045 are read literally, without guessing missing decimal points. Names match trimmed, case-insensitive User initials, using benchman first or fitter only when benchman is blank. Duplicate initials show the raw value marked ambiguous; unmatched initials remain visible. Vertical rows and missing staff are Unknown / not recorded. The Benchman filter uses only benchman, consistently with other reports.</p></details>
      {!report.rows.length && <p className="data-status">No saw changes match these filters.</p>}
      <section className={`summary-panel ${styles.panel}`} aria-label="Saw changes detail log">
        <div className={`table-scroll ${styles.scroll}`} tabIndex={0} role="region" aria-label="Scrollable saw changes table">
          <table className={styles.table}><caption className="visually-hidden">All filtered saw changes, newest createdAt date first</caption>
            <thead><tr>{['Date', 'Saw Number', 'Date Time On', 'Date Time Off', 'Comment', 'extraComment', 'deviation', 'fullName'].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
            <tbody>{report.rows.map((row, index) => <tr key={`${row.source}:${row.formId}:${index}`}>
              <td>{row.day || `${row.createdAt || 'Unknown'} (invalid / not recorded)`}</td><td>{numbers.get(row.sawId) || `${row.sawId} (unknown saw)`}</td>
              <td>{row.timeOn || 'Not recorded'}</td><td>{row.timeOff || 'Not recorded'}</td><td>{row.commentLabel || 'Not recorded'}</td><td>{row.extraComment || 'Not recorded'}</td><td>{row.deviation?.trim() ? row.deviation : 'Not recorded'}</td><td>{row.fullName}</td>
            </tr>)}</tbody>
            <tfoot><tr><th scope="row" colSpan={6}>Total</th><td>{report.total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6 })}</td><td /></tr></tfoot>
          </table>
        </div>
      </section>
    </>}
  </>;
}
