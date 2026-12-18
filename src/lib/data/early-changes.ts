import 'server-only';
import { readRows } from './database';
import type { EarlyChange } from '../reports/early-changes';

export async function getEarlyChanges() {
  const result = await readRows<Omit<EarlyChange, 'changedEarly'> & { changedEarly: number | null }>(
    `SELECT sawId, timeOn, timeOff, createdAt, benchman, changedEarly FROM SawChangeHorizontal
     UNION ALL SELECT sawId, timeOn, timeOff, createdAt, NULL AS benchman, changedEarly FROM SawChangeVertical`);
  if (!result.ok) return result;
  return { ok: true as const, data: result.data.map(row => ({ ...row,
    changedEarly: row.changedEarly === null ? null : row.changedEarly !== 0 })) };
}
