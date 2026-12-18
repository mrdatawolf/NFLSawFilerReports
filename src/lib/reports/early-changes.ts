import { aggregate, type ChangeInput, type Filters } from './hours-ran';
export interface EarlyChange extends ChangeInput { changedEarly: boolean | null }
export interface SawPoint {
  sawId: string; sawNumber: string; times: number; hours: number; longest: number;
  early: number; known: number; averageEarly: number | null; averageHours: number;
}
// Reuse the complete hours/filter/exclusion rule, including the eight-hour cap.
// Null flags do not contribute to the boolean average's denominator.
export function aggregateEarly(rows: EarlyChange[], filters: Filters) {
  const report = aggregate(rows, filters);
  const counts = (subset: EarlyChange[]) => new Map(aggregate(subset, filters).summaries.map(s => [s.sawId, s.times]));
  const early = counts(rows.filter(r => r.changedEarly === true));
  const known = counts(rows.filter(r => r.changedEarly !== null));
  const summaries = report.summaries.map(s => ({ ...s, early: early.get(s.sawId) || 0,
    known: known.get(s.sawId) || 0, averageHours: s.hours / s.times,
    averageEarly: known.get(s.sawId) ? (early.get(s.sawId) || 0) / known.get(s.sawId)! : null }));
  const times = summaries.reduce((n,s) => n + s.times, 0);
  return { summaries, excluded: report.excluded, undated: report.undated,
    averageHours: times ? summaries.reduce((n,s) => n + s.hours, 0) / times : null };
}
