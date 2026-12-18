import 'server-only';
import { readRows } from './database';
import type { SideGrindingRow } from '../reports/side-grinding';

export function getSideGrinding() {
  return readRows<SideGrindingRow>(`SELECT g.formId, g.sawId, s.sawNumber,
    g.createdAt, g.filer, g.sideClearanceLeft, g.sideClearanceRight, g.kerf
    FROM SideGrinding g LEFT JOIN Saw s ON s.id = g.sawId`);
}
