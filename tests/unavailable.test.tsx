import React from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const mocks = vi.hoisted(() => ({ all: vi.fn(), close: vi.fn(), open: vi.fn() }));
vi.mock("better-sqlite3", () => ({
  default: class {
    constructor(...args: unknown[]) { mocks.open(...args); }
    prepare() { return { all: mocks.all }; }
    close() { mocks.close(); }
  },
}));
import { getSaws } from "../src/lib/data/queries";
import Home from "../src/app/page";

beforeEach(() => { vi.useFakeTimers(); vi.resetAllMocks(); });
afterEach(() => { vi.useRealTimers(); });

for (const code of ["SQLITE_BUSY", "SQLITE_LOCKED", "SQLITE_BUSY_SNAPSHOT", "SQLITE_LOCKED_SHAREDCACHE"]) {
  test(`${code} retries at 50/100/200ms and renders a user-visible unavailable state`, async () => {
    mocks.all.mockImplementation(() => { throw Object.assign(new Error("private path /private/db"), { code }); });
    const page = Home();
    expect(mocks.open).toHaveBeenCalledTimes(1);
    expect(mocks.close).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(49);
    expect(mocks.open).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(mocks.open).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(100);
    expect(mocks.open).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(200);
    const html = renderToStaticMarkup(await page);
    expect(mocks.open).toHaveBeenCalledTimes(4);
    expect(mocks.close).toHaveBeenCalledTimes(4);
    for (const call of mocks.open.mock.calls) {
      expect(call[1]).toEqual({ readonly: true, fileMustExist: true, timeout: 0 });
    }
    expect(html).toContain('role="alert"');
    expect(html).toContain("Data temporarily unavailable");
    expect(html).not.toContain("/private/db");
    expect(html).toContain("Hours ran reports are available");
    expect(html).toContain("Benchman");
    expect(html).toContain("Start date");
  });
}

test("transient opening errors retry; successful attempt closes its connection", async () => {
  mocks.open.mockImplementationOnce(() => { throw Object.assign(new Error("busy"), { code: "SQLITE_BUSY" }); });
  mocks.all.mockReturnValue([]);
  const query = getSaws();
  await vi.runAllTimersAsync();
  expect(await query).toEqual({ ok: true, data: [] });
  expect(mocks.open).toHaveBeenCalledTimes(2);
  expect(mocks.close).toHaveBeenCalledTimes(1);
});

test("non-transient errors return unavailable immediately", async () => {
  mocks.all.mockImplementation(() => { throw Object.assign(new Error("bad database"), { code: "SQLITE_CORRUPT" }); });
  expect(await getSaws()).toMatchObject({ ok: false, error: { code: "DATA_UNAVAILABLE" } });
  expect(mocks.open).toHaveBeenCalledTimes(1);
  expect(mocks.close).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});
