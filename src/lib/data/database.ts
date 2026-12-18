import "server-only";
import Database from "better-sqlite3";
import path from "node:path";

export const DATA_UNAVAILABLE = "Data temporarily unavailable. Please try again shortly.";
export type DataResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: "DATA_UNAVAILABLE"; message: string } };

const RETRY_DELAYS_MS = [50, 100, 200] as const;

function isTransient(error: unknown): boolean {
  if (!error || typeof error !== "object" || !("code" in error)) return false;
  return typeof error.code === "string" &&
    /^(SQLITE_BUSY|SQLITE_LOCKED)(_|$)/.test(error.code);
}

// Internal primitive: callers supply SELECT statements only. No connection or
// write API is exposed; the SQLite open flag enforces this even if SQL is wrong.
export async function readRows<T>(sql: string): Promise<DataResult<T[]>> {
  const filename = path.resolve(/* turbopackIgnore: true */ process.env.SAW_DB_PATH || "Examples/app-db.sqlite3");
  for (let attempt = 0; ; attempt++) {
    let db: Database.Database | undefined;
    try {
      db = new Database(filename, { readonly: true, fileMustExist: true, timeout: 0 });
      const data = db.prepare<[], T>(sql).all();
      return { ok: true, data };
    } catch (error) {
      if (!isTransient(error) || attempt >= RETRY_DELAYS_MS.length) {
        // Do not expose filesystem paths, SQL, or production data in the UI/logs.
        return { ok: false, error: { code: "DATA_UNAVAILABLE", message: DATA_UNAVAILABLE } };
      }
    } finally {
      db?.close();
    }
    // Release the connection before waiting; retry with a fresh read-only handle.
    await new Promise<void>((resolve) => setTimeout(resolve, RETRY_DELAYS_MS[attempt]));
  }
}
