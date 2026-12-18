# Project Definition

## Purpose

The mill runs a Prisma/SQLite-backed floor application ("saw filer" app) that
records every saw change, bench (level/tension) job, CNC grind, side grind,
and tipping (annealing/stelliting) event, along with what went wrong (a
standardized comment/root-cause taxonomy) and how it was addressed. Today,
management views this data through a 14-page Power BI report built on a
manual export of the database.

This project replaces that Power BI report with a purpose-built, self-hosted
web dashboard that reads the live database directly, so the mill is no
longer dependent on Power BI licensing/tooling for this reporting need and
can extend the reports beyond what Power BI currently shows (in particular,
the root-cause/comment taxonomy that today's report does not surface).

## Users and stakeholders

- Mill supervisors and managers: saw performance and downtime trends.
- Filers and benchmen: their own saw and shift data.
- On-site plant/corporate staff: same views, viewed from the mill's internal
  network.

All users are on the mill's local network. There is no off-site or internet
access requirement.

## Desired outcomes

- Phase 1: The existing Power BI report's pages are reproduced with
  equivalent filters (saw, benchman, date range) and visuals (hours-ran
  trends, per-saw tables, times-ran vs. average-hours comparisons, early
  saw-change analysis), so the report can be retired without loss of
  visibility.
- Phase 2 (future, separately scoped): New reporting on the `Comment`
  root-cause taxonomy (what went wrong, and what fixed it) across saw
  changes, CNC grinds, benching, side grinding, and tipping — an angle the
  current Power BI report does not cover.

## Scope

### Included (Phase 1)

- A web dashboard reading the mill's SQLite database directly (see
  [ADR-001](decisions/ADR-001-dashboard-architecture.md) for how).
- Reproducing the known Power BI pages: total/average hours ran (all saws
  and per-saw), times-ran vs. average-hours-ran, times-ran vs. average
  early-changes, with their filters (Saw, Benchman, date range).
- LAN-only deployment with no authentication.

### Excluded (for now)

- Any off-site/internet-facing access or authentication system.
- New analysis beyond replicating the existing Power BI pages (deferred to
  Phase 2).
- Writing to the production database. This dashboard is read-only.
- A data-sync/replication pipeline (a direct-read approach was chosen; see
  ADR-001).

## Constraints

- The production application's database is SQLite, not a client/server
  database. The dashboard must tolerate SQLite's concurrency/locking model,
  especially once reading over a network share (see ADR-001 risk notes).
- 7 of the Power BI report's 14 pages have been captured as reference
  screenshots so far: 4 in `Examples/*.png` (pages 8–11: Times Ran vs Avg
  Hours Ran, # times ran vs avg early change, # Hours Ran - All Saws,
  # Hours Ran - Saw) and 3 in `Examples/More/*.png` (pages 5–7: Side
  Grinding, Saw Changes, Times Ran vs Total Hours). The remaining ~7 pages
  (including Process, User, Early Saw Changes) are currently broken in the
  source Power BI file itself and cannot be screenshotted until the human
  fixes or recovers them; they are out of scope until then.
- No existing web stack constrains this project; the stack is a fresh choice
  for this repository (see ADR-001).

## Domain language

- **Saw**: A physical saw blade, identified by `sawNumber`, tracked from
  `dateAdded` to an optional `dateRemoved`, with a `lastServiceDate`.
- **Form**: A dated, user-attributed record that one of the specific event
  tables (below) attaches to via `formId`.
- **SawChangeHorizontal / SawChangeVertical**: A record of swapping a saw on
  a horizontal or vertical mill position, with `timeOn`/`timeOff`,
  `benchman`/`fitter`, a measured `deviation`, a `changedEarly` flag (the
  saw was swapped before its expected run time), and a root-cause `Comment`.
- **Benching**: A level/tension bench job on a saw, with `totalTime` and
  before/after comments.
- **Cnc**: A CNC grind job, with `kerf`, `timeToGrind`, `shift`, `fitter`,
  and an optional `grinderId`.
- **SideGrinding**: Side-clearance and kerf measurements for a saw.
- **Tipping**: Annealing/stelliting (saw-tip hardening) parameters for a saw.
- **Comment**: A standardized, hierarchical (`parentId`) tag describing what
  happened (e.g. `hit_something`, `pulling-toward-guide`,
  `lots_of_damage_corners`), scoped to a `formType`. This is the root-cause
  taxonomy referenced in Phase 2.
- **Constant**: Per-form-type validation thresholds (e.g. `MAX_DEV`,
  `MIN_KERF`/`MAX_KERF`) used by the floor app, useful context for flagging
  out-of-spec measurements in reports.
- **Greaseboard**: The physical board tracking which saw currently occupies
  which mill position.
- **User / Role / Position**: Mill staff, their role (Worker, Benchman,
  Admin), and mill position assignments.
- **Deviation**: A measured tracking/alignment error recorded at saw change,
  compared against `Constant.MAX_DEV`.
- **Benchman / Fitter**: Staff roles recorded (often as free-text initials)
  on saw-change, benching, and CNC records — not always a foreign key to
  `User`, which reporting logic must account for.
