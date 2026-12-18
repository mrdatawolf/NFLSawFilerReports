import type { DataResult } from "../lib/data/database";

export function DataStatus({ result }: { result: DataResult<unknown> }) {
  return result.ok ? (
    <p className="data-status" role="status">Data source available.</p>
  ) : (
    <p className="data-status unavailable" role="alert">{result.error.message}</p>
  );
}
