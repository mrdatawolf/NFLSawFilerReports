# Hours-ran report rules

Routes: `/hours-ran` (all saws) and `/hours-ran/saw` (one saw). GET parameters
`saw` (database ID), `benchman`, `startDate`, `endDate` make filters bookmarkable.
Apply filters submits all controls together. Blank dates mean all history; the
single-saw route defaults to the first saw in the existing sorted saw query.
Reset on that route retains the selected saw. All-saw rows link to the single-saw
view and preserve other filters. Saws without matching valid runs display zeros.

## Parsing and derivation

Inspecting all 17,999 changes found:

- Clock-only `h:mm AM/PM` (eight valid pairs).
- `MM/DD/YY, hh:mm AM/PM` including one narrow nonbreaking space before PM and
  one extra space / single-digit hour.
- createdAt: US `M/D/YYYY` dates, `M/D/YYYY, h:mm:ss AM/PM`, and
  `MM/DD/YY, hh:mm AM/PM`, with padded/unpadded month/day/hour variants.
- One vertical record has literal `Invalid Date` for both endpoints.

The parser trims/collapses whitespace (including Unicode spaces), explicitly
matches US month/day/year and 12-hour time, and validates calendar dates and
clock components. Two-digit years mean 2000–2099. No locale-dependent Date.parse
of source strings is used. Arithmetic uses UTC as a timezone-neutral container
for mill wall-clock components: host timezone and DST do not change results.
No actual source timezone is inferred.

Each horizontal or vertical row is a separate run (UNION ALL, no deduplication).
Both endpoints must include a time and must either both carry dates or both be
clock-only. Dated endpoints retain full elapsed days. Clock-only endpoints use
createdAt's day; an earlier end rolls forward exactly one day. Equal endpoints
are zero-hour runs. Invalid endpoints, mixed pairs, reversed dated runs, or an
invalid/missing createdAt exclude the row from both hours and run counts.
There is no Form.date fallback. Hours = elapsed milliseconds / 3,600,000.
After elapsed-time computation and before any aggregation, hours are clamped to
a maximum of 5 per run (300 minutes), matching the original `Saw Change`
Power Query in [POWERBI_FORMULAS.md](POWERBI_FORMULAS.md):
`if elapsed_minutes < 300 then elapsed_minutes else 300`. Exactly 300 minutes
retains its full 5.0 hours; only longer runs have their contribution reduced.
Capped runs still count toward Total Times Ran; their capped hours feed totals,
averages, longest runs, and derived minutes. No downtime subtraction or rounding
before aggregation is applied.

Saw summaries count valid runs, sum hours, and take the maximum run hours.
Trends group by start date (Date On), sum hours and divide by valid daily run
count for average hours. Bubble Y is daily total hours; bubble area is daily
minutes on (= hours × 60), inferred from the screenshot. Missing dates have no
points; the line connects observed dates. Display values use two decimal places.

Date filters match the **createdAt calendar date**, inclusively, consistent with
the screenshot filter label; chart X remains Date On. Benchman values are trimmed
and uppercased without alias inference. Vertical rows have no benchman column and
join blank horizontal benchmen under “Unknown / not recorded”; selecting a named
benchman excludes these rows. All three filters combine with AND.

Invalid-run exclusions are counted after saw/benchman/date filtering. Records
without valid createdAt are counted separately after saw/benchman filtering,
because their inclusion in a date range is unknowable. Invalid URL selections or
dates show a validation message and no report; empty valid results show a message.
Read errors use the existing safe unavailable state.

## Known interpretation limits

The example contains 453 dated runs longer than 24 hours (maximum 312.2667 hours).
These source durations remain unchanged; each now contributes at most 5 hours
under the original Power Query cap. No derived run exceeds 5 hours.
All-history totals are 17,998 valid runs, 69,655.1500 hours, 1,053 Date On
buckets, one excluded row, zero undated rows; maximum Longest Hours Ran is 5.0.
The Horizontal+Vertical union remains intentional per human decision; these
totals do not claim equivalence with the original Horizontal-only report.
The screenshot's per-saw “Average Hours Ran” axis appears to
show a count; this implementation uses the requested arithmetic average in hours.
Absolute start/end inputs replace the screenshot's relative-month control.
