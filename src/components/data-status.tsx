import type { DataResult } from "../lib/data/database";

export function DataStatus({ result }: { result: DataResult<unknown> }) {
  return result.ok ? null : (
    <p className="data-status unavailable" role="alert">{result.error.message}</p>
  );
}
