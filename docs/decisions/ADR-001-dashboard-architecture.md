# ADR-001: Dashboard stack and data access approach

Status: Accepted
Date: 2026-09-21
Decision owners: Patrick (human), Jarvis (planning)
Related tasks and contracts: TASK-001, TASK-002, TASK-003

## Context

The mill wants to replace its 14-page Power BI report (built on a manual
export of the saw filer app's database) with a custom, self-hosted web
dashboard. See `docs/PROJECT.md` for full purpose and scope.

Key facts gathered during planning:

- The production floor app's database is SQLite, not a client/server
  database (this was confirmed directly, not assumed from the example file).
- The dashboard will be used only on the mill's local network, by
  supervisors, filers/benchmen, and on-site plant staff. There is no
  off-site or internet access requirement.
- No authentication system is required; the LAN is treated as trusted.
- No existing web stack constrains this project.
- For now, the dashboard reads `Examples/app-db.sqlite3` via a configurable
  path. Later, that path will point at the live production `.sqlite3` file
  on an SMB network share, so the dashboard reads the same file the floor
  app is actively writing to.

## Decision

1. **Stack**: A Next.js (React) application serves both the UI and the data
   access layer (API routes/server components). Charting uses Recharts
   and/or ECharts.
2. **Data access**: The app reads the SQLite file directly (no replica, no
   sync pipeline) at a path supplied via an environment variable (e.g.
   `SAW_DB_PATH`). In development this points at `Examples/app-db.sqlite3`;
   in production it will point at the SMB share path. The dashboard is
   strictly read-only against this file.
3. **Deployment**: A single LAN-reachable service, no authentication, no
   internet exposure.
4. **Scope phasing**: Phase 1 reproduces the existing Power BI pages only.
   New analysis (e.g. the `Comment` root-cause taxonomy) is explicitly
   deferred to a separately approved Phase 2.

## Alternatives considered

- **Rebuild the Power BI report itself** instead of a custom app: rejected
  — the human wants to move off Power BI for this use case.
- **Third-party BI tool (Metabase/Superset)**: rejected in favor of a
  custom app for full control over replicating the specific Power BI visuals
  and future root-cause analysis.
- **Data-sync/replica approach** (a scheduled snapshot copy of the SQLite
  file, read locally instead of over SMB): recommended by Jarvis as safer,
  but explicitly declined by the human in favor of direct reads from the
  SMB path. See risk below, which is accepted rather than mitigated by
  architecture.
- **Python (Streamlit/Dash)**: recommended by Jarvis as a faster path to
  multi-page filtered report UIs, but the human chose Next.js/React instead.
- **Reuse existing User/Role/pin accounts or a separate login**: rejected
  in favor of no authentication, since the LAN is trusted and off-site
  access was ruled out.

## Consequences

### Benefits

- Full control over replicating Power BI's specific visuals and filters,
  and room to add new report types later.
- No new infrastructure beyond the app itself: no database server, no sync
  job, no auth system to build or maintain.
- Simple deployment story for a LAN-only internal tool.

### Costs and risks

- **Accepted risk — SMB direct reads**: SQLite's file-locking model is not
  fully reliable over network filesystems (SMB/NFS). Reading the live file
  directly, while the floor app is actively writing to it, can produce
  transient read errors (e.g. "database is locked") and carries a small
  risk of read corruption under concurrent access. The human was informed
  of this and chose direct SMB reads over a snapshot-copy approach anyway.
  Implementation must treat this as an expected failure mode, not an edge
  case:
  - Open the SQLite connection read-only per query (no persistent write
    handle held by the dashboard).
  - Retry transient `SQLITE_BUSY`/locked errors with backoff.
  - Surface a clear "data temporarily unavailable" state to users on
    read failure rather than crashing the page.
  - If read errors prove frequent in practice, revisit this ADR in favor of
    the snapshot-copy alternative above.
- Free-text `benchman`/`fitter` fields (not always foreign keys to `User`)
  mean per-person reporting may need name/initials normalization; this is
  an implementation-time detail to watch for, not an architectural blocker.
- Only 4 of 14 Power BI pages are documented so far; the remaining pages
  are out of scope until the human supplies additional screenshots or the
  source `.pbix` file.

## Follow-up work

- Revisit the SMB direct-read risk if it causes operational problems.
- Scope Phase 2 (root-cause/`Comment` taxonomy reporting) as a separate ADR
  or task once Phase 1 is accepted.
- Scope the remaining ~10 Power BI pages once reference material is
  available.
