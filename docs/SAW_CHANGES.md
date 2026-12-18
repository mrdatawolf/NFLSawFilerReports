# Saw Changes detail log

`/saw-changes` uses the shared GET controls: `saw` (ID), `benchman`,
`startDate`, `endDate`. All filters combine with AND; dates match createdAt
inclusively using the existing explicit wall-clock parser. Benchman keys are
trimmed/uppercased, with blank horizontal and all vertical rows grouped under
Unknown / not recorded. Name resolution does not alter this filter.

Each horizontal/vertical event remains a separate row, even with invalid run
times or deviation. The query uses UNION ALL and the same extracted projection
and Comment LEFT JOIN as the existing entity queries. Missing taxonomy matches
retain the legacy commentName fallback. User reads select only initials and
fullName; no PIN or other account fields. Existing read-only/retry access applies.

Date displays the parsed createdAt day; on/off timestamps retain source text,
including clock-only values and Invalid Date. Undated rows remain visible with
an explicit label for all-history requests, but are excluded when either date
bound is set; their count is shown for the selected saw/benchman scope. Rows sort
by createdAt day descending, then source and formId. Missing saw references retain
the saw ID with an unknown-saw label. Blank cells say Not recorded.

## Deviation

Trim surrounding whitespace. Accept a whole-string signed decimal with digits,
optionally a fractional part, or a leading decimal separator followed by digits.
A single comma can replace the period as a decimal separator. Examples: `.015`,
`.1`, `+.020`, `-.200`, `-0.0300`, `,025`, ` .040`, `0.0100`, `.0245`, `.000`.
Integers are literal: `100` = 100, `150` = 150, `045` = 45. No scale correction
or unit inference. Reject non-finite conversions. Blank/null values are excluded
and counted separately from malformed values. Whole-string matching rejects
partial parses, exponents, grouping separators, units, quotes and trailing signs.

Observed rejected text: `.`, `..030`, `..055`, `.ooo`, `+/100`, `Snake`,
`.150+`, `.050+`, `.300+`, `.4"`, and `'025`. Do not guess repairs or replace
these with zero. Preserve the original deviation in the row. This intentionally
differs from the original Power Query's typo repairs and row dropping.

Sum every filtered row's accepted value using compensated addition (no per-row
rounding); excluded deviations never remove rows. The footer shows 2–6 decimal
places (display rounding only) and remains visible while scrolling. There is no
pagination or truncation.

Read-only inspection of the example: 9,015 horizontal + 8,984 vertical = 17,999
rows; 5,782 blank and 15 malformed deviations; total **933.2345**. Independent
Python Decimal sums: horizontal **403.4050**, vertical **529.8295**. The screenshot
shows **404.11**, so summing deviations is plausible given the horizontal subtotal,
but exact Power BI equivalence is unconfirmed. The explicit combined-table scope,
source snapshot/date selection and different cleanup rule preclude asserting an
exact match. No number was adjusted to reproduce the screenshot.

## fullName

For horizontal rows, use trimmed benchman if nonblank; otherwise trimmed fitter.
Match User.initials after trimming and uppercasing. A single matching user with a
nonblank fullName yields its trimmed fullName. No match or missing fullName yields
`<raw value> (unmatched / not recorded)`. Multiple matching user records yield
`<raw value> (ambiguous initials)` regardless of order; do not choose a person or
fall through to fitter when a nonblank benchman is unmatched/ambiguous. Blank
staff and every vertical row yield **Unknown / not recorded**. No Form.userId,
active-user preference, alias inference, or attribution to a form's submitter.

Actual data has 11 nonblank benchmen (DM 7, JP 2, JS 1, ST 1), all uniquely
matched. The other 9,004 horizontal rows have both staff fields blank. Fitters
on the 11 recorded rows are BB 2, DM 2 and `select-one` 7, but benchman takes
precedence. Two User records share normalized **KD**, with distinct fullNames;
neither is referenced by these saw changes. Synthetic tests exercise collisions,
unmatched initials, fitter fallback and the `select-one` placeholder explicitly.

## Validation limits

All 17,999 rows render server-side (~3.38 MB HTML; 741 ms in the narrow render
test). Browser layout, scrolling and memory/performance remain to be checked on
desktop/mobile outside the socket-restricted sandbox. No pagination introduced.
Real SMB concurrency remains subject to ADR-001. Full history grows with the data.
