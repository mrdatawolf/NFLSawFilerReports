import { TotalHoursReportPage } from '../../components/total-hours-report';
import type { SearchParams } from '../../lib/reports/hours-ran';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export default async function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return TotalHoursReportPage({ params: await searchParams });
}
