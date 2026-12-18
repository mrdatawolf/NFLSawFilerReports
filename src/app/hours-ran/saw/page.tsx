import { HoursReportPage } from '../../../components/hours-report';
import type { SearchParams } from '../../../lib/reports/hours-ran';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export default async function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return HoursReportPage({ params: await searchParams, singleSaw: true });
}
