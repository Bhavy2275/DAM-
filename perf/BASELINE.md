# DAM local baseline

Run on 2026-12-18 on perf/audit-20261218. See baseline.json for bytes, hashes, statement counts, plans and timings. The isolated copy includes existing local client changes. No production traffic.

Run pwsh -File perf/run.ps1 from the checkout against the existing local Docker fixture dam-perf-20261218 and temporary damperf20261218 copy. The initial -Baseline switch captures an unindexed reference once. Subsequent runs compare that exact fixture and write after.json. Requires the original synthetic IDs, timestamps and generated dependencies. Do not point this at another database. Run node ../perf/trace.cjs and node ../perf/assets.cjs from the isolated server directory for mock and helper checks.

One warm request and one unauthorized check per path, then sequential full cycles for at least 15 seconds. Percentiles in ms use nearest rank. Each route had 32 baseline samples, so p99 is the maximum. No concurrent traffic. The loopback harness uses actual route authentication with a short-lived synthetic staff token. It excludes server startup, global middleware, login, browser rendering and external integrations. RSS and CPU include the Node request generator, excluding Docker PostgreSQL. Entry weight includes HTML and referenced build assets, excluding runtime fetches. No RLS parity claim.

| GET | p50 | p95 | p99 |
|---|---:|---:|---:|
| products |107.08|187.30|213.79|
| products?search=P1999 |80.94|114.33|157.37|
| clients |27.20|36.67|38.49|
| clients?search=499 |24.18|33.42|35.43|
| quotations |94.14|122.81|125.57|
| dashboard/stats |81.38|108.99|125.16|
| quotations/q1 |22.91|37.97|39.29|

## Write investigation

Commit 7d166db describes an old zero-total backfill. client/src/pages/Quotations.jsx lines 36–42 issues the POST on mount concurrently with the list GET. The administrator-only handler in server/routes/quotations.js lines 342–374 has no zero-total predicate. It updates even correct rows and may race a save or list read. The helper at lines 88–118 and the bulk route both use final amounts, recommendation A fallback and the same GST fallback. Calls at lines 278, 442, 524, 564, 604, 627, 675, 731 and 783 cover several save paths. The helper catches errors. Existing stored totals and full historical coverage are unverified. Do not remove the backfill without independent reconciliation of legacy rows and explicit financial authorization.

Mock callbacks issued one findMany and 1,000 update calls for 1,000 quotations. Reorder used one ownership read plus 10, 50 or 100 sequential updates respectively. These are ORM calls, not measured SQL round trips. Batch lines 154–278 also perform a per-item save and conditional recommendation replacement. No financial, authorization or transaction changes.

Initial asset fixture produced 21 synchronous reads for 20 images plus one cached logo. Neither wizard thumbnail had intrinsic dimensions or lazy loading.
