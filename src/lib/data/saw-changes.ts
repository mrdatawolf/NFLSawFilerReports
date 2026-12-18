import 'server-only';
import { readRows } from './database';
import { changeSelect } from './queries';
import type { DetailChange, StaffName } from '../reports/saw-changes';

// Reuse the existing change projection/Comment join; UNION ALL retains every event.
export function getDetailChanges() {
  return readRows<DetailChange>(`SELECT h.formId, h.sawId, h.commentId, h.commentName, h.timeOn, h.timeOff,
    h.extraComment, h.deviation, h.changedEarly, h.position, h.createdAt, h.updatedAt,
    h.commentLabel, h.commentDescription, h.benchman, h.fitter, 'horizontal' AS source FROM (${changeSelect('SawChangeHorizontal')}) h
    UNION ALL SELECT v.*, NULL AS benchman, NULL AS fitter, 'vertical' AS source
    FROM (${changeSelect('SawChangeVertical')}) v`);
}

export function getStaffNames() {
  return readRows<StaffName>('SELECT initials, fullName FROM User');
}
