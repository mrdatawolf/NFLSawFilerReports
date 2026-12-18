import { benchmanKey, parseTime, type Filters } from './hours-ran';
import type { SawChangeVertical } from '../data/types';

export interface DetailChange extends Omit<SawChangeVertical, 'changedEarly'> {
  changedEarly: number | null;
  benchman: string | null;
  fitter: string | null;
  source: 'horizontal' | 'vertical';
}
export interface StaffName { initials: string; fullName: string }
export const UNKNOWN_NAME = 'Unknown / not recorded';

// Whole-string decimal grammar: no guessed typo repairs, units, exponents or grouping.
export function parseDeviation(raw: string | null): number | null {
  const value = raw?.trim().replace(',', '.');
  if (!value || !/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(value)) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}
export function staffIndex(users: StaffName[]) {
  const index = new Map<string, StaffName[]>();
  for (const user of users) {
    const key = user.initials.trim().toUpperCase();
    if (key) index.set(key, [...(index.get(key) || []), user]);
  }
  return index;
}
export function resolveFullName(row: Pick<DetailChange, 'source' | 'benchman' | 'fitter'>, users: ReturnType<typeof staffIndex>) {
  if (row.source === 'vertical') return UNKNOWN_NAME;
  const raw = row.benchman?.trim() || row.fitter?.trim();
  if (!raw) return UNKNOWN_NAME;
  const matches = users.get(raw.toUpperCase()) || [];
  if (matches.length > 1) return `${raw} (ambiguous initials)`;
  return matches[0]?.fullName.trim() || `${raw} (unmatched / not recorded)`;
}
export function buildDetailLog(changes: DetailChange[], users: StaffName[], filters: Filters) {
  const names = staffIndex(users);
  let total = 0, correction = 0, blank = 0, invalid = 0, undated = 0;
  const rows = [];
  for (const row of changes) {
    if (filters.saw && row.sawId !== filters.saw || filters.benchman && benchmanKey(row.benchman) !== filters.benchman) continue;
    const day = parseTime(row.createdAt)?.day;
    if (!day) undated++;
    if ((filters.startDate || filters.endDate) && !day) continue;
    if (day && (filters.startDate && day < filters.startDate || filters.endDate && day > filters.endDate)) continue;
    const deviation = parseDeviation(row.deviation);
    if (deviation === null) { if (!row.deviation?.trim()) blank++; else invalid++; }
    else { const adjusted = deviation - correction; const next = total + adjusted; correction = (next - total) - adjusted; total = next; }
    rows.push({ ...row, day, fullName: resolveFullName(row, names) });
  }
  rows.sort((a, b) => (b.day || '').localeCompare(a.day || '') || a.source.localeCompare(b.source) || a.formId.localeCompare(b.formId));
  return { rows, total, blank, invalid, undated };
}
