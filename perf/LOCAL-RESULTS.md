# DAM local checks • 18 December 2026

Only the synthetic PostgreSQL fixture was used. The tests cover selected paths. No changes to financial logic, permissions, schema files, transactions, rate limits, payment code or recalculation. No deployment. See BASELINE.md for fixture requirements and write-path investigation.

## Observations

One sequential 15-second run per configuration. 32 cycles before, 39 after. Timings are milliseconds. Small samples make p95 and p99 sensitive to outliers. Each of the seven warm response hashes matched. Query counts include the user check.

| GET | p95 before | p95 after | queries before/after | bytes before/after |
|---|---:|---:|---:|---:|
| products |187.30|152.23|2/2|819781/819781|
| products?search=P1999 |114.33|15.19|2/2|412/412|
| clients |36.67|46.64|2/2|160281/160281|
| clients?search=499 |33.42|19.81|2/2|322/322|
| quotations |122.81|136.67|3/3|427341/427341|
| dashboard/stats |108.99|104.88|4/4|1959/1959|
| quotations/q1 |37.97|35.74|5/5|11292/11292|

Peak sampled Node RSS increased from 169,410,560 to 185,192,448 bytes. CPU averaged 83.94% then 81.24% of one core. The driver and app share a process. Client and quotation list p95 increased in this run. Intermediate runs after the search change recorded 35.48 and 125.47 ms respectively. Repeat with controlled request rates before attributing differences. No conclusion about leaks, capacity, cloud savings or production speed. DB CPU, concurrent connections under load, egress and bills remain unmeasured.

## Scope and rollback

- 036ce90 establishes the harness. Run pwsh -File perf/run.ps1 from the project. Run node ../perf/routes.cjs separately from the isolated server folder after the build with local Chrome installed. Browser responses including writes are intercepted, with external page traffic blocked.
- 6b419b7 records the local-only index experiment in indexed.json. Separate concurrent B-tree indexes on QuotationItem(quotationId, sno) and ItemRecommendation(quotationItemId, label) changed both scans from 9,990 discarded rows to zero. Hits changed from 124 and 182 to 3 and 21. They remain in the local container only. For an unindexed comparison use a fresh isolated fixture. No destructive SQL or rollout migration included. Production would require separate write, storage and locking analysis.
- 2bc87eb defers wizard and settings bundles. HTML and directly linked assets fell from 392,078 to 373,580 bytes gzip. First visits need additional chunks. Excel stays eager and the original handler is unchanged. The mocked quotations page issued one recalculation request as before.
- dc974ae filters candidate rows using literal runs of 3–32 ASCII digits. The original JS search still runs, and product attribute parsing follows text matching. Both measured searches returned one row from PostgreSQL instead of 2,000 or 500. Sequential scans remain. Equal client timestamps can cost an additional read to preserve ordering. Thirty search comparisons passed. Screens that fetch the whole list still transfer it.
- 2a4176e defers wizard thumbnails. Chrome requested 18 of 100 images initially and loaded the final image on scroll. Offscreen images can load later.
- 0d993cb removes blocking local PDF reads. The fixture counted 21 synchronous reads before and zero after, including a logo cache check. All three pre-render HTML comparisons with populated recommendation A matched the original source. No actual Chromium PDF print comparison or PDF latency claim.
- Each application change can be rolled back with git revert of its individual hash on the audit branch. The index experiment is independent of Git. No financial backfill changes are proposed without reconciliation and separate authorization.

Client and server builds passed. Unauthenticated GETs returned 401. Lint remains at 56 errors and 6 warnings. The server test script remains a failing placeholder. No type-check script exists. Supabase RLS, real browser sessions, production integrations, financial writes and load testing were outside these local checks.
