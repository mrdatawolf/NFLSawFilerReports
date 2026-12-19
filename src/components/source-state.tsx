import type { DataResult } from "../lib/data/database";

export function SourceState({ results }: { results: readonly DataResult<unknown>[] }) {
  const state = results.length === 0 ? "none"
    : results.every(result => result.ok) ? "available" : "unavailable";
  return <span hidden data-source-state={state} />;
}
