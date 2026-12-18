import "server-only";
import { readRows, type DataResult } from "./database";
import type { Saw, Form, Comment, SawChangeHorizontal, SawChangeVertical } from "./types";

export function getSaws(): Promise<DataResult<Saw[]>> {
  return readRows<Saw>(`SELECT id, sawNumber, dateAdded, dateRemoved,
    lastServiceDate, createdAt, updatedAt, sawLength FROM Saw ORDER BY sawNumber, id`);
}

export function getForms(): Promise<DataResult<Form[]>> {
  return readRows<Form>(`SELECT id, date, userId, updatedAt FROM Form ORDER BY date, id`);
}

export function getComments(): Promise<DataResult<Comment[]>> {
  return readRows<Comment>(`SELECT id, createdAt, updatedAt, formType, name,
    description, parentId FROM Comment ORDER BY name, id`);
}

type RawChange<T extends SawChangeVertical> = Omit<T, "changedEarly"> & { changedEarly: number | null };

// Shared projection and Comment LEFT JOIN for entity queries and the detail UNION.
export function changeSelect(table: "SawChangeHorizontal" | "SawChangeVertical") {
  return `SELECT
    e.formId, e.sawId, e.commentId, e.commentName, e.timeOn, e.timeOff,
    e.extraComment, e.deviation, e.changedEarly, e.position, e.createdAt, e.updatedAt,
    ${table === "SawChangeHorizontal" ? "e.benchman, e.fitter," : ""}
    COALESCE(c.name, e.commentName) AS commentLabel,
    c.description AS commentDescription
    FROM ${table} e LEFT JOIN Comment c ON c.id = e.commentId`;
}

async function getChanges<T extends SawChangeVertical>(
  table: "SawChangeHorizontal" | "SawChangeVertical",
): Promise<DataResult<T[]>> {
  const result = await readRows<RawChange<T>>(`${changeSelect(table)} ORDER BY e.formId`);
  if (!result.ok) return result;
  return { ok: true, data: result.data.map((row) => ({
    ...row,
    changedEarly: row.changedEarly === null ? null : row.changedEarly !== 0,
  }) as T) };
}

export function getSawChangesHorizontal(): Promise<DataResult<SawChangeHorizontal[]>> {
  return getChanges<SawChangeHorizontal>("SawChangeHorizontal");
}

export function getSawChangesVertical(): Promise<DataResult<SawChangeVertical[]>> {
  return getChanges<SawChangeVertical>("SawChangeVertical");
}
