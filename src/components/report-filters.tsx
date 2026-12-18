import type { Filters } from '../lib/reports/hours-ran';
interface Option { value: string; label: string }
interface Props { saws: Option[]; benchmen: Option[]; filters: Filters; singleSaw?: boolean; action: string }
export function ReportFilters({ options }: { options?: Props }) {
  return <section className="filters" aria-labelledby="filters-heading">
    <h2 id="filters-heading">Report filters</h2>
    <p id="filters-help">{options ? 'Date range includes createdAt dates, inclusive. Leave dates blank for all history.' : 'Filters will be available on report pages.'}</p>
    <form method="get" action={options?.action}>
      <fieldset disabled={!options} aria-describedby="filters-help">
        <legend className="visually-hidden">Saw, Benchman, and date range</legend>
        <label>Saw<select name="saw" defaultValue={options?.filters.saw || ''}>
          {!options?.singleSaw && <option value="">All saws</option>}
          {options?.saws.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}
        </select></label>
        <label>Benchman<select name="benchman" defaultValue={options?.filters.benchman || ''}>
          <option value="">All benchmen</option>{options?.benchmen.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}
        </select></label>
        <div className="date-range">
          <label>Start date<input name="startDate" type="date" defaultValue={options?.filters.startDate} /></label>
          <label>End date<input name="endDate" type="date" defaultValue={options?.filters.endDate} /></label>
        </div>
        {options && <button type="submit">Apply filters</button>}
      </fieldset>
      {options && <a className="reset-filters" href={options.singleSaw ? `${options.action}?saw=${encodeURIComponent(options.filters.saw)}` : options.action}>Reset filters</a>}
    </form>
  </section>;
}
