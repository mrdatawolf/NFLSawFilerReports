# Original Power BI formulas

This document preserves the actual DAX measures from the source Power BI
report (`SawDataReports`), supplied directly by the human, as ground truth
for how the original report computed its numbers. Use this to settle
derivation questions instead of guessing from screenshots alone.

Status: **Partial.** The human has supplied the measures that operate on
Power BI's live-connected data model first, and said more will follow for
the measures used against the stored/exported data model (the one that
corresponds to `Examples/app-db.sqlite3`'s shape). Field names below may not
map 1:1 onto this repo's SQLite schema until that second set arrives —
treat this batch as confirming *intent and arithmetic*, not as literal
column references to implement against.

## Benching table

```dax
HoursOnBench = SUM(Benching[totalTimeHours]) + SUM(Benching[totalTimeMinutes]) / 60
Times benched = COUNT(Benching[sawId])
TimesRetipped = CALCULATE(COUNTROWS(Benching), SEARCH("retip", Benching[extraComment], , 0) > 0)
```

Notes:

- `totalTimeHours`/`totalTimeMinutes` are Power BI model columns, not
  present in our raw `Benching.totalTime` TEXT field (e.g. `"1:00"`). This
  implies the original model split `totalTime` on `:` into separate
  hours/minutes components upstream (in Power Query). If/when a Benching
  report page is scoped, `totalTime` should be parsed the same way (split
  on `:`, hours + minutes/60), not treated as a single decimal.
- `Times benched` is a plain row count of `Benching` under whatever filters
  are active — no distinct-saw logic, no early-run/valid-run filtering.
- `TimesRetipped` counts `Benching` rows whose `extraComment` contains the
  substring "retip" (DAX `SEARCH` is case-insensitive). This is a
  free-text keyword match, not a structured flag — replicate as a
  case-insensitive substring search on `extraComment`, not a dedicated
  column.

## Cnc table

```dax
GraphAdjustedKerf = MAX(Cnc[kerf]) * 1000
LCI = 130
UCI = 137
```

Notes:

- `kerf` is stored as inches (e.g. `.129`); multiplying by 1000 converts to
  thousandths of an inch for charting — a control chart (SPC-style), given
  `LCI`/`UCI` (lower/upper control interval) constants of 130/137
  thousandths. No CNC page has been screenshotted yet; when one is, this is
  the expected scale and reference-line values.

## FlattenedBenching table

```dax
Times benched2 = COUNT(FlattenedBenching[sawId])
TimesRetipped2 = CALCULATE(COUNTROWS(Benching), SEARCH("retip", Benching[extraComment], , 0) > 0)
```

Notes:

- `FlattenedBenching` is a separate Power BI table/query, presumably a
  flattened expansion of something on `Benching` (candidate: the
  `beforeComments`/`afterComments` JSON array columns, expanded to one row
  per comment). Its exact source is unconfirmed — ask if a Benching-related
  page surfaces a need for this distinction.
- `TimesRetipped2` is defined identically to `TimesRetipped` (still
  referencing `Benching`, not `FlattenedBenching`) — likely the same
  measure reused in a visual grouped by the flattened dimension.

## SawChanges (combined horizontal/vertical) table

```dax
TimeRanHours = SawChanges[Total Minutes ON] / 60
```

Notes:

- Confirms the original "hours ran" derivation is simple elapsed time in
  minutes, divided by 60 — consistent with this repo's own implementation
  (`docs/HOURS_RAN.md`: elapsed milliseconds / 3,600,000). This measure
  itself has **no cap**; whatever produced `[Total Minutes ON]` upstream is
  not shown here, so this does not confirm or rule out the original report
  having its own cap elsewhere.
- This validates the "TimeRanHours" naming/semantics already used in the
  `/early-changes` page's second scatter chart (TASK-003) — that axis's
  interpretation matches the original model's field name and arithmetic.

## Stored-data Power Query (M) source — `Examples/SQL Files/`

The human supplied the actual Power Query M source for each table/query in
the report, connecting via ODBC to
`\\<mill-file-server>\<share>\app-db.sqlite3` — the same SQLite file this
project's dashboard reads directly, confirming ADR-001's approach against
the real production setup, not just this repo's `Examples/app-db.sqlite3`
copy.

### `Saw Change Horizontal` / `Saw Change Verticle` (base queries)

Straightforward type conversion of `SawChangeHorizontal`/`SawChangeVertical`
(datetime columns, drop `commentName`), each tagged with a literal
`Type` column (`"Horizontal"` / `"Verticle"`). Vertical additionally drops
rows where `timeOn = "Invalid Date"` literally.

### `Saw Change` (the combined query feeding the report's hours/times visuals)

```
Source = Table.NestedJoin(#"Saw Change Horizontal", {"sawId"}, #"Saw Change Verticle", {"sawId"}, "SawChangeVertical", JoinKind.FullOuter)
#"Filtered Rows" = Table.SelectRows(Source, each [timeOn] <> null and [timeOn] <> "")
...
#"Added Custom" = Table.AddColumn(..., "Total Minutes ON", each if Duration.TotalMinutes([timeOff]-[timeOn]) < 300 then Duration.TotalMinutes([timeOff]-[timeOn]) else 300)
```

Two findings here change what "matching the original" actually means:

1. **The real cap is 5 hours (300 minutes), not 8.** `Total Minutes ON` —
   the field the `TimeRanHours` DAX measure divides by 60 — is explicitly
   clamped to a maximum of 300 minutes per run. This is almost certainly
   the source of the ~5-hour ceiling visible in the original bubble-chart
   screenshot that this project's own implementation could not explain at
   the time. **This repo currently caps at 8 hours instead**, a value the
   human chose without this information (see `docs/HOURS_RAN.md` and
   TASK-002's review history).
2. **The combined query only actually contains Horizontal rows.** The
   `Table.NestedJoin` joins on `sawId` (not row/form identity) with
   `JoinKind.FullOuter`, then nests all matching Vertical rows for that saw
   into an unexpanded `SawChangeVertical` table-column that is never
   expanded and is dropped by the later `Table.SelectColumns` step. Because
   only the Horizontal side contributes top-level scalar columns like
   `timeOn`, any row that exists only on the Vertical side has `timeOn =
   null` in this joined shape — and the very next step,
   `Table.SelectRows(..., [timeOn] <> null and [timeOn] <> "")`, filters
   those rows out entirely. **In effect, every hours-ran/times-ran/
   early-change visual in the original report (`TimeRanHours`, Total/Avg
   Hours Ran, Times Ran, Times Changed Early, etc.) is computed from
   `SawChangeHorizontal` only — `SawChangeVertical` data never reaches
   those numbers**, whether or not that was intentional. **This repo
   currently unions Horizontal + Vertical** for all of these metrics
   (TASK-002/TASK-003), which is more complete but will not numerically
   match the original report.

Remaining cleanup in this query: deviation text repairs (`"+/100"` → `"0"`,
literal `".ooo"` → `"0"`, stray quote characters removed, exact `"."` → `"0"`,
exact `""` → `"0"`, comma decimal separator → period), then rows still
failing numeric conversion on `deviation` are dropped. A second, *uncapped*
duration field (`Minutes On`, via `([Date Time Off]-[Date Time On])*1440`)
is also computed but is not what `TimeRanHours` uses.

### `Benching`

Confirms the earlier DAX notes: `totalTime` (e.g. `"1:00"`) is split on `:`
into `totalTimeHours`/`totalTimeMinutes` (nulls after split → 0), and rows
that error on that split (no `:` present at all, e.g. fully blank
`totalTime`) are **dropped**, not treated as zero.

### `Cnc`

Extensive text repair on `kerf` before any numeric use: comma → period,
leading `"0."` and `"/"` cleanup, blank → `"0"`, several exact-match typo
fixes (`"1."` → `".1"`, `"01"` → `".01"`, `".38"` and the garbled `"1-37"`/
`"1-39"` → `"0"`). Confirms `kerf` needs similarly aggressive, specifically
enumerated cleanup, not just a generic float parse, if a CNC page is ever
built.

### `FlattenedBenching`

Confirmed as a query built **on top of the `Benching` query output**
(`Source = Benching`), not a separate base table — it expands `Saw` and a
nested join to `SawChanges`→`Position` to attach `sawNumber`/`positionId`/
position `name` onto each Benching row. Not a JSON-array flatten as
speculated earlier.

### `Forms`, `Saw`, `Greaseboard`

Lower-priority context: `Form.date` has known corrupted-year typos
(`9202`→`2023`, `202`→`2023`) hand-patched in the original query — supports
this project's existing decision not to use `Form.date` as a fallback.
`Saw` derives extra owner/split fields from parsing `sawNumber` on `-`
(`Current Owner`, `Previous Owner`, `SawSplit1..3`, `Original Saw ID`) —
not used by any task scoped so far. `Greaseboard` is a passthrough with no
transformation.

## Decisions made (2026-09-22)

Both findings above were corrections to already-shipped, human-reviewed
work (TASK-002/TASK-003), raised to the human rather than silently changed:

- **Per-run cap: switch from 8 hours to 5 hours (300 minutes)**, matching
  the original Power Query exactly. Tracked as TASK-007.
- **Horizontal/Vertical scope: keep the existing union of both tables.**
  The human explicitly chose to keep this repo's more complete behavior
  over replicating the original's Horizontal-only limitation, treating the
  original's silent exclusion of Vertical data as a bug rather than a rule
  to preserve. No code change needed for this one.
