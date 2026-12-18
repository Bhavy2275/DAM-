# Synchronized local click tests

100 simultaneous clicks met both timing targets in both preconnected trials. At 150 results varied. At 200 and 250 the search/detail target was missed in both trials. At 500 and 1,000 both targets were missed in both trials.

One k6 virtual user per click, one authenticated GET each, evenly split across clients, quotations, product search, quotation detail and client search. All used the same synthetic staff identity. Each size started a separate local Express process with the original development limits. The test loaded the isolated server copy from 3684c85 and local PostgreSQL with the two experimental indexes. Newer workspace edits were excluded. No page rendering, writes, PDF creation, login bursts or admin recalculation were simulated.

Warm runs staggered CORS preflight before the common click time. Only GETs count below. Times include connection and response transfer in milliseconds. Launch spread measures how closely the requests started. Peak counts overlapping requests observed at the server. Targets were list p95 below 2,000 ms, lookup p95 below 1,000 ms and fewer than 1% failures.

| Trial | Clicks | Launch spread | Peak | Median | Overall p95 | List p95 | Lookup p95 | Failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| burst-25.json | 25 | 6 | 25 | 343 | 472 | 492 | 362 | 0 |
| burst-warm-50.json | 50 | 1 | 50 | 440 | 676 | 703 | 543 | 0 |
| burst-warm-75-repeat.json | 75 | 1 | 75 | 312 | 460 | 480 | 385 | 0 |
| burst-warm-75.json | 75 | 1 | 75 | 677 | 906 | 987 | 839 | 0 |
| burst-100.json | 100 | 18 | 86 | 744.5 | 1122 | 1097 | 1123 | 0 |
| burst-warm-100-repeat.json | 100 | 1 | 100 | 390 | 580 | 610 | 486 | 0 |
| burst-warm-100.json | 100 | 3 | 100 | 688.5 | 1076 | 1143 | 855 | 0 |
| burst-warm-125-repeat.json | 125 | 1 | 125 | 556 | 694 | 731 | 677 | 0 |
| burst-warm-150-repeat.json | 150 | 1 | 150 | 761 | 1001 | 1028 | 956 | 0 |
| burst-warm-150.json | 150 | 4 | 150 | 1759 | 2242 | 2302 | 2204 | 0 |
| burst-warm-200-repeat.json | 200 | 2 | 200 | 873 | 1141 | 1196 | 1106 | 0 |
| burst-warm-200.json | 200 | 6 | 200 | 1366.5 | 1936 | 2074 | 1875 | 0 |
| burst-250.json | 250 | 45 | 101 | 1705 | 2761 | 2761 | 2757 | 0 |
| burst-warm-250-repeat.json | 250 | 3 | 250 | 1387 | 1694 | 1743 | 1657 | 0 |
| burst-warm-250.json | 250 | 8 | 250 | 2445.5 | 3518 | 3630 | 3452 | 0 |
| burst-cold-300.json | 300 | 11 | 96 | 619.5 | 1237 | 1248 | 1204 | 53 |
| burst-500.json | 500 | 149 | 121 | 803 | 2989 | 3062 | 2964 | 210 |
| burst-warm-500-repeat.json | 500 | 6 | 500 | 2258 | 3021 | 3062 | 2956 | 0 |
| burst-warm-500.json | 500 | 21 | 500 | 4121 | 6206 | 6253 | 6117 | 0 |
| burst-warm-750.json | 750 | 23 | 750 | 10659.5 | 14668 | 14732 | 14647 | 0 |
| burst-warm-1000-repeat.json | 1000 | 15 | 1000 | 4697 | 6170 | 6208 | 6117 | 0 |
| burst-warm-1000.json | 1000 | 53 | 1000 | 8106.5 | 11114 | 11114 | 11115 | 0 |

Files with no mode in their name are the initial fresh-connection tests. The first fresh-connection series stopped at 500 clicks after 210 failures before Express. A diagnostic run at 300 recorded 53 connection failures and stopped. Failed attempts are included in fresh-connection elapsed times. These tests cannot identify the exact network or operating-system cause. All preconnected runs reached full overlap without errors. A fresh-connection burst of 1,000 was deliberately omitted after the error stops.

Results vary with host load. The server, generator and Docker database share the same PC. These figures do not establish production capacity or a sustained request rate. On the same isolated fixture, use PowerShell 7 and run perf/load/burst.ps1 for the three preconnected targets. Use -Repeat for a second series or -Mode cold for new connections. Stop on error spikes.
