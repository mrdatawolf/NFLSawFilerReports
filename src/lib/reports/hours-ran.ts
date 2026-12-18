/** Mill wall-clock values: UTC arithmetic deliberately avoids host timezone/DST. */
export function parseTime(value: string | null): { day: string | null; ms: number; hasTime: boolean } | null {
  const text = value?.trim().replace(/\s+/gu, ' ');
  if (!text) return null;
  const match = /^(?:(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})(?:, )?)?(?:(\d{1,2}):(\d{2})(?::(\d{2}))? (AM|PM))?$/.exec(text);
  if (!match || (!match[1] && !match[4])) return null;
  const [, month, day, year, hour, minute, second, period] = match;
  if (hour && (+hour < 1 || +hour > 12 || +minute > 59 || +(second || 0) > 59)) return null;
  let base = 0;
  if (year) {
    const y = year.length === 2 ? 2000 + +year : +year;
    if (y < 1000) return null;
    base = Date.UTC(y, +month - 1, +day);
    const date = new Date(base);
    if (date.getUTCFullYear() !== y || date.getUTCMonth() !== +month - 1 || date.getUTCDate() !== +day) return null;
  }
  return { day: year ? new Date(base).toISOString().slice(0, 10) : null,
    ms: base + (hour ? ((+hour % 12 + (period === 'PM' ? 12 : 0)) * 3600 + +minute * 60 + +(second || 0)) * 1000 : 0), hasTime: !!hour };
}
export interface ChangeInput { sawId: string; timeOn: string; timeOff: string; createdAt: string | null; benchman: string | null }
export interface Run { sawId: string; benchman: string; createdDay: string; day: string; hours: number }
export const UNKNOWN_BENCHMAN = 'unknown:';
export function benchmanKey(value: string | null) { return value?.trim() ? `name:${value.trim().toUpperCase()}` : UNKNOWN_BENCHMAN; }
export function deriveRun(row: ChangeInput): Run | null {
  const on = parseTime(row.timeOn), off = parseTime(row.timeOff), created = parseTime(row.createdAt);
  if (!on?.hasTime || !off?.hasTime || !created?.day || !!on.day !== !!off.day) return null;
  let duration = off.ms - on.ms;
  if (!on.day && duration < 0) duration += 86400000;
  if (duration < 0) return null;
  return { sawId: row.sawId, benchman: benchmanKey(row.benchman), createdDay: created.day,
    day: on.day || created.day, hours: Math.min(duration / 3600000, 5) };
}
export interface Filters { saw: string; benchman: string; startDate: string; endDate: string }
export type SearchParams = Record<string, string | string[] | undefined>;
export function readFilters(params: SearchParams, defaultSaw = ''): { filters: Filters; error?: string } {
  const first = (key: string) => typeof params[key] === 'string' ? params[key] as string : '';
  const filters = { saw: first('saw') || defaultSaw, benchman: first('benchman'), startDate: first('startDate'), endDate: first('endDate') };
  for (const date of [filters.startDate, filters.endDate]) {
    if (date && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !parseTime(`${date.slice(5,7)}/${date.slice(8)}/${date.slice(0,4)}`))) return { filters, error: 'Enter valid start and end dates.' };
  }
  return { filters, ...(filters.startDate && filters.endDate && filters.startDate > filters.endDate ? { error: 'Start date must be on or before end date.' } : {}) };
}
export function aggregate(rows: ChangeInput[], filters: Filters) {
  const groups = new Map<string, { sawId: string; times: number; hours: number; longest: number }>();
  const days = new Map<string, { day: string; timestamp: number; hours: number; times: number; average: number; minutes: number }>();
  let excluded = 0, undated = 0;
  for (const row of rows) {
    if (filters.saw && row.sawId !== filters.saw || filters.benchman && benchmanKey(row.benchman) !== filters.benchman) continue;
    const created = parseTime(row.createdAt)?.day;
    if (!created) { undated++; continue; }
    if (filters.startDate && created < filters.startDate || filters.endDate && created > filters.endDate) continue;
    const run = deriveRun(row);
    if (!run) { excluded++; continue; }
    const group = groups.get(run.sawId) || { sawId: run.sawId, times: 0, hours: 0, longest: 0 };
    group.times++; group.hours += run.hours; group.longest = Math.max(group.longest, run.hours); groups.set(run.sawId, group);
    const day = days.get(run.day) || { day: run.day, timestamp: Date.parse(`${run.day}T00:00:00Z`), hours: 0, times: 0, average: 0, minutes: 0 };
    day.hours += run.hours; day.times++; day.average = day.hours / day.times; day.minutes = day.hours * 60; days.set(run.day, day);
  }
  return { summaries: [...groups.values()], trends: [...days.values()].sort((a,b)=>a.timestamp-b.timestamp), excluded, undated };
}
export type HoursReport = ReturnType<typeof aggregate>;
