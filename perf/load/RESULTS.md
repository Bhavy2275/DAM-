# DAM local load tests • 18 December 2026

## What changed in the measurement

The previous 15-second measurements completed 32 original cycles versus 39 optimized cycles, about 22% more requests. The same Node process generated traffic, collected Prisma events, buffered JSON and served the API. A single high sample can move the nearest-rank p95 when there are only 32 observations. Those runs cannot isolate an application memory increase.

For the matched comparison, four fresh processes ran original, current, current, original with two warmups and 32 measured cycles of seven GETs each. Both versions used the same local PostgreSQL data and the same two experimental indexes. Original routes came from 77fbe59. The quotation route is unchanged. All 896 timed bodies matched the original SHA-256 references. The paired test includes the driver in Node RSS. The k6 tests below separate the driver.

| Matched measurement | Original | Current |
|---|---:|---:|
| Client list p50 / p95 ms | 31.83 / 45.29 | 28.51 / 44.54 |
| Quotation list p50 / p95 ms | 99.59 / 136.83 | 99.88 / 125.77 |
| Client list summed Prisma duration p95 ms | 16 | 12 |
| Quotation list summed Prisma duration p95 ms | 35 | 33 |
| Peak sampled RSS MiB, two runs | 157.29 / 158.10 | 145.04 / 147.51 |
| Peak V8 heap MiB | 51.31 / 51.33 | 45.03 / 45.03 |
| Post-GC heap MiB | 20.07 / 20.07 | 20.10 / 20.10 |

Full-list query signatures were identical across all four runs. EXPLAIN ANALYZE on the indexed local fixture showed sequential scans of 500 clients and 1,000 quotations for the client list. Quotation listing scanned 1,000 quotations and 10,000 line items for counts plus a 500-client lookup. The two experimental detail indexes were unused for these lists. SQL time is only part of total latency. Prisma result transfer, JSON encoding, garbage collection, scheduling and loopback transfer share the remaining time. Their separate contributions were not established.

The previous increases did not reproduce consistently. The data supports unequal work and run-to-run variation as plausible contributors. It does not prove the exact cause of the earlier peaks. Neither the short tests nor forced GC exclude a slow native-memory leak.

## Paced k6 results

Thresholds were p95 below 2,000 ms for lists, below 1,000 ms for detail/search and HTTP failures below 1%. All three paced stages passed. Client metrics use completed k6 samples including setup for totals. Peak in-flight requests come from the server.

| Peak VUs | Requests | Mean req/s | Peak in flight | Lists p95 ms | Search/detail p95 ms | All HTTP p99 ms | HTTP errors |
|---:|---:|---:|---:|---:|---:|---:|---:|
|100|380|8.39|4|146.63|40.83|151.22|0|
|500|815|10.55|6|155.09|44.58|175.55|0|
|1,000|1,327|11.32|9|151.57|41.50|173.24|0|

| VUs | Start / peak / 10 s idle RSS MiB | Post-GC heap MiB | App CPU | DB container CPU | Peak sampled DB connections |
|---:|---:|---:|---:|---:|---:|
|100|93.7 / 131.4 / 97.6|22.3|25.84%|5.64%|4|
|500|87.4 / 153.1 / 98.6|22.5|31.04%|6.38%|6|
|1,000|87.4 / 172.4 / 126.9|22.6|32.80%|6.89%|9|

CPU averages use one logical core as 100%. Samples are approximately two seconds apart. The DB observer uses a connection and sampling can miss short spikes. The full 1,000-VU run retained 121.3 MiB RSS after forced GC versus 87.4 MiB at cold start. RSS includes reserved heap, native libraries, sockets and allocator pages. The retained JS heap was nearly identical across stages.

## Workload and limits

Grafana k6 v2.4.0 ran on Windows against 127.0.0.1:55439 and Docker PostgreSQL on 127.0.0.1:55438. The harness loaded the actual Express middleware and routes, excluding bootstrapping and startup side effects. Each fresh stage used one synthetic staff login shared by all VUs and one idempotent synthetic client save. It checked the stored client was identical and restored the disposable account's original password hash. Reads rotated through clients, quotations, product search, quotation detail and client search. No admin recalculation, payments, emails, PDFs, external uploads or other financial workflows ran. No pagination exists for these endpoints.

Ramps of 10, 42 and 82 seconds were followed by a 25-second hold and 10-second ramp down. Pauses between requests were 10–11.2, 42–47 and 82–92 seconds respectively to respect the unchanged single-IP development limiter. Many users did one read. This measures paced VUs, without establishing capacity for simultaneous requests, independent logins or busy employees. All VUs initiated traffic. At 500 VUs two more responses finished on the server than k6 recorded during ramp down. The first two server artifacts group paths after Express routing. Use k6 tags for those stages. Later runs capture original paths before routing.

Reproduce in the existing isolated local fixture with PowerShell 7 and the verified temporary k6 binary. Run compare.ps1 once, then local.ps1 -Users 100, 500 and 1000 separately. Use local.ps1 -Users 500 -Fast for the limiter test. Review results before increasing traffic. Scripts require the original temp copy and synthetic dataset. The raw paired.jsonl, k6-*.json and server-*.json are alongside this report.

## Faster test and first observed constraint

At 500 VUs with a 20-second ramp and 10–11.2 seconds between actions, k6 stopped on the first observed HTTP 429 after about 26 seconds. The server saw 1,000 successes and two 429s from overlapping requests. k6 recorded 999 completed requests including both 429s, a 0.20% error rate. In-flight responses at cancellation explain the different totals. This stage ended early. List p95 was 166.90 ms, lookup p95 was 71.45 ms and peak overlap was 11 requests. k6 averaged 38.08 requests/s until the stop. The first constraint was the existing 1,000 requests per minute per address development policy in server/index.js, not a measured database ceiling. The production-mode configuration differs and was never exercised.

App RSS started at 87.4 MiB and was 177.9 MiB after ten seconds idle. It fell naturally to 96.1 MiB by 60 seconds, before forced GC. Heap also fell from 63.6 to 22.6 MiB. This demonstrates why an early reading can overstate persistent use. The DB container averaged 23.76% of one core, app CPU 111.22%, and peak sampled connections were 10 of 100. No 5xx responses occurred.

Keep the limiter and all business logic unchanged. For future comparisons, match request counts and pacing, separate the traffic generator and record at least a minute of idle recovery. A longer soak and a representative peak request rate by route and client address would be needed to quantify production headroom. A daily user count alone cannot establish that rate.
