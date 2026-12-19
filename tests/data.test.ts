import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import Database from "better-sqlite3";
import { createHash } from "node:crypto";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { getSaws, getForms, getComments, getSawChangesHorizontal, getSawChangesVertical } from "../src/lib/data/queries";
import { readRows } from "../src/lib/data/database";

const fixtureDb = process.env.SAW_DB_PATH!;
const hash = () => createHash("sha256").update(readFileSync(fixtureDb)).digest("hex");
const originalHash = hash();
const temporary = mkdtempSync(path.join(tmpdir(), "saw-data-tests-"));
let reference: Database.Database;

beforeAll(() => {
  reference = new Database(fixtureDb, { readonly: true, fileMustExist: true });
});
afterAll(() => {
  reference.close();
  rmSync(temporary, { recursive: true, force: true });
  expect(hash()).toBe(originalHash);
});

describe("typed queries against the read-only fixture", () => {
  test("Saw matches all stored fields and unset path selects a SQLite fallback", async () => {
    vi.stubEnv("SAW_DB_PATH", undefined);
    // Redirect the fallback before the driver can open any local database.
    const resolve = vi.spyOn(path, "resolve").mockImplementationOnce((filename) => {
      expect(filename).toMatch(/\.sqlite3$/);
      return fixtureDb;
    });
    const result = await getSaws().finally(() => { resolve.mockRestore(); vi.unstubAllEnvs(); });
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error.message);
    expect(result.data).toEqual(reference.prepare("SELECT * FROM Saw ORDER BY sawNumber, id").all());
    expect(result.data.length).toBeGreaterThan(0);
  });
  test("Form matches stored fields", async () => {
    const result = await getForms();
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error.message);
    expect(result.data).toEqual(reference.prepare("SELECT * FROM Form ORDER BY date, id").all());
  });
  test("Comment matches taxonomy fields", async () => {
    const result = await getComments();
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error.message);
    expect(result.data).toEqual(reference.prepare("SELECT * FROM Comment ORDER BY name, id").all());
  });
  for (const [table, query] of [
    ["SawChangeHorizontal", getSawChangesHorizontal],
    ["SawChangeVertical", getSawChangesVertical],
  ] as const) {
    test(`${table} preserves rows and resolves comment labels`, async () => {
      const result = await query();
      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error(result.error.message);
      const expected = reference.prepare(`SELECT e.*,
        COALESCE(c.name, e.commentName) AS commentLabel, c.description AS commentDescription
        FROM ${table} e LEFT JOIN Comment c ON e.commentId = c.id ORDER BY e.formId`).all() as
        Array<Record<string, unknown> & { changedEarly: number | null }>;
      expect(result.data).toEqual(expected.map(row => ({ ...row,
        changedEarly: row.changedEarly === null ? null : row.changedEarly !== 0,
      })));
      expect(result.data.length).toBeGreaterThan(0);
      expect(result.data.some(row => row.commentDescription !== null)).toBe(true);
    });
  }
});

test("SAW_DB_PATH switches sources without changing code and missing files are not created", async () => {
  const alternate = path.join(temporary, "alternate.sqlite3");
  // Only this disposable synthetic fixture is opened for writing.
  const fixture = new Database(alternate);
  fixture.exec(readFileSync("tests/fixtures/schema.sql", "utf8"));
  fixture.prepare("INSERT INTO Saw (id, sawNumber, dateAdded, dateRemoved) VALUES (?, ?, ?, ?)")
    .run("fixture-id", "fixture-saw", "2026-01-01", "");
  fixture.close();
  try {
    process.env.SAW_DB_PATH = alternate;
    const result = await getSaws();
    expect(result.ok && result.data.map(saw => saw.sawNumber)).toEqual(["fixture-saw"]);
    const missing = path.join(temporary, "missing.sqlite3");
    process.env.SAW_DB_PATH = missing;
    expect(await getSaws()).toMatchObject({ ok: false, error: { code: "DATA_UNAVAILABLE" } });
    expect(existsSync(missing)).toBe(false);
  } finally { process.env.SAW_DB_PATH = fixtureDb; }
});

test("driver rejects writes on a disposable copy and the copy remains unchanged", async () => {
  const copy = path.join(temporary, "readonly.sqlite3");
  copyFileSync(fixtureDb, copy);
  const before = createHash("sha256").update(readFileSync(copy)).digest("hex");
  process.env.SAW_DB_PATH = copy;
  try {
    const result = await readRows("DELETE FROM Saw");
    expect(result).toMatchObject({ ok: false, error: { code: "DATA_UNAVAILABLE" } });
    expect(createHash("sha256").update(readFileSync(copy)).digest("hex")).toBe(before);
  } finally { process.env.SAW_DB_PATH = fixtureDb; }
});

test("a real exclusive lock on a disposable copy recovers after release", async () => {
  const copy = path.join(temporary, "locked.sqlite3");
  copyFileSync(fixtureDb, copy);
  const locker = new Database(copy);
  locker.exec("BEGIN EXCLUSIVE");
  process.env.SAW_DB_PATH = copy;
  const timer = setTimeout(() => locker.exec("ROLLBACK"), 75);
  try {
    const result = await getSaws();
    expect(result.ok).toBe(true);
  } finally {
    clearTimeout(timer);
    if (locker.inTransaction) locker.exec("ROLLBACK");
    locker.close();
    process.env.SAW_DB_PATH = fixtureDb;
  }
});

test("read-only driver reads a WAL database with committed data still in its WAL", async () => {
  const fixturePath = path.join(temporary, "wal.sqlite3");
  const fixture = new Database(fixturePath);
  fixture.pragma("journal_mode = WAL");
  fixture.exec("CREATE TABLE probe (value TEXT); INSERT INTO probe VALUES ('committed-in-wal')");
  process.env.SAW_DB_PATH = fixturePath;
  try {
    expect(existsSync(`${fixturePath}-wal`)).toBe(true);
    expect(await readRows<{ value: string }>("SELECT value FROM probe")).toEqual({
      ok: true, data: [{ value: "committed-in-wal" }],
    });
  } finally { fixture.close(); process.env.SAW_DB_PATH = fixtureDb; }
});
