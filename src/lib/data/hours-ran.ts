import 'server-only';
import { readRows } from './database';
import type { ChangeInput } from '../reports/hours-ran';

// One read gives both event tables a consistent SQLite statement snapshot.
export function getHoursChanges() {
  return readRows<ChangeInput>(`SELECT sawId, timeOn, timeOff, createdAt, benchman FROM SawChangeHorizontal
    UNION ALL SELECT sawId, timeOn, timeOff, createdAt, NULL AS benchman FROM SawChangeVertical`);
}
