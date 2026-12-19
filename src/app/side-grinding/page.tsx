import { SourceState } from '../../components/source-state';
import { getSaws } from '../../lib/data/queries';
import { getSideGrinding } from '../../lib/data/side-grinding';
import { filterSideGrinding } from '../../lib/reports/side-grinding';
import { benchmanKey, readFilters, UNKNOWN_BENCHMAN, type SearchParams } from '../../lib/reports/hours-ran';
import { DataStatus } from '../../components/data-status';
import { ReportFilters } from '../../components/report-filters';
import styles from './page.module.css';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export default async function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const [saws, grinding] = await Promise.all([getSaws(), getSideGrinding()]);
  const title = <>
    <SourceState results={[saws, grinding]} />
    <h1>Side Grinding</h1>
  </>;
  if (!saws.ok) return <>{title}<DataStatus result={saws} /></>;
  if (!grinding.ok) return <>{title}<DataStatus result={grinding} /></>;
  const { filters, error } = readFilters(params);
  const benchmen = [...new Set(grinding.data.map(row => benchmanKey(row.filer)))].sort().map(value => ({ value, label: value === UNKNOWN_BENCHMAN ? 'Unknown / not recorded' : value.slice(5) }));
  const invalid = error || (filters.saw && !saws.data.some(s => s.id === filters.saw) ? 'Select a known saw.' : '') ||
    (filters.benchman && !benchmen.some(b => b.value === filters.benchman) ? 'Select a known benchman.' : '');
  const rows = invalid ? null : filterSideGrinding(grinding.data, filters);
  return <>{title}<ReportFilters options={{ saws: saws.data.map(s => ({ value: s.id, label: s.sawNumber })), benchmen, filters, action: '/side-grinding' }} />
    <p className="quality-note">The Benchman filter uses the filer recorded for each side grind. Measurements are displayed as recorded. Rows without a valid createdAt date appear only when both date filters are blank.</p>
    {invalid ? <p role="alert" className="data-status unavailable">{invalid}</p> : rows && <>
      {!rows.length && <p className="data-status">No side grinding records match these filters.</p>}
      <section className={`summary-panel ${styles.panel}`} aria-label="Side grinding detail log">
        <div className={`table-scroll ${styles.scroll}`} tabIndex={0} role="region" aria-label="Scrollable side grinding table">
          <table className={styles.table}><caption className="visually-hidden">All filtered side grinding records, newest createdAt date first</caption>
            <thead><tr>{['createdAt', 'Saw', 'Left Clearance', 'Right Clearance', 'Kerf'].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
            <tbody>{rows.map((row, index) => <tr key={`${row.formId}:${index}`}>
              <td>{row.day || `${row.createdAt || 'Unknown'} (invalid / not recorded)`}</td>
              <td>{row.sawNumber ?? `${row.sawId} (unknown saw)`}</td>
              <td>{row.sideClearanceLeft}</td><td>{row.sideClearanceRight}</td><td>{row.kerf}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </section>
    </>}
  </>;
}
