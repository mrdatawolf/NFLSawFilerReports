import { SourceState } from "../components/source-state";
import { DataStatus } from "../components/data-status";
import { ReportFilters } from "../components/report-filters";
import { getSaws } from "../lib/data/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function Home() {
  const result = await getSaws();
  return <>
    <SourceState results={[result]} />
    <h1>Saw reporting dashboard</h1>
    <p className="intro">A shared home for mill saw reports.</p>
    <DataStatus result={result} />
    <ReportFilters />
    <section className="placeholder" aria-labelledby="reports-heading">
      <h2 id="reports-heading">Reports</h2>
      <p>Hours ran reports are available from the navigation above. Times ran and early-change reports are coming soon.</p>
    </section>
  </>;
}
