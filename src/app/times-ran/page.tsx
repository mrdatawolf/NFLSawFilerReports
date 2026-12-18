import { ComparisonReportPage } from '../../components/comparison-report';
import type { SearchParams } from '../../lib/reports/hours-ran';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export default async function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return ComparisonReportPage({ params: await searchParams, early: false });
}
