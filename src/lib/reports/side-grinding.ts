import { benchmanKey, parseTime, type Filters } from './hours-ran';

export interface SideGrindingRow {
  formId: string;
  sawId: string;
  sawNumber: string | null;
  createdAt: string;
  filer: string;
  sideClearanceLeft: string;
  sideClearanceRight: string;
  kerf: string;
}

export function filterSideGrinding(records: SideGrindingRow[], filters: Filters) {
  return records.map(row => ({ ...row, day: parseTime(row.createdAt)?.day ?? null }))
    .filter(row => {
      if (filters.saw && row.sawId !== filters.saw) return false;
      // The shared UI/GET name is Benchman; this source records the person as filer.
      if (filters.benchman && benchmanKey(row.filer) !== filters.benchman) return false;
      if ((filters.startDate || filters.endDate) && !row.day) return false;
      if (row.day && (filters.startDate && row.day < filters.startDate || filters.endDate && row.day > filters.endDate)) return false;
      return true;
    })
    .sort((a, b) => (b.day || '').localeCompare(a.day || '') || a.formId.localeCompare(b.formId));
}
