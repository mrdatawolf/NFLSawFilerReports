import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildTestDb } from './build-test-db.mjs';

export default function setup() {
  const dir = mkdtempSync(join(tmpdir(), 'saw-tests-'));
  process.env.SAW_DB_PATH = join(dir, 'test.sqlite3');
  buildTestDb(process.env.SAW_DB_PATH);
  return () => rmSync(dir, { recursive: true, force: true });
}
