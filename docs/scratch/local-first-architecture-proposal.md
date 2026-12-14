---
status: provisional
created: 2026-12-14
audience: Texas LandlordMapper sync (2026-12-20)
related:
  - docs/active-spikes/frontend-search-provenance.md
  - docs/superpowers/plans/2026-11-03-google-cloud-backend-migration.md
---
# Architecture Options & Local-First Proposal

> Provisional discussion brief for the 2026-12-20 Texas LandlordMapper sync. Nothing here changes `main` or replaces Tingting's Cloud SQL work; it gives the team concrete measured numbers for deciding runtime ownership (`#511`) and long-term hosting.

## Why Revisit Runtime Architecture Now
Texas LandlordMapper is a partnership between Greater Austin Tenants Organizers (GATO) and Open Austin, not a high-write consumer web application. Its core dataset updates on a monthly/weekly scrape cadence in `Texas-LandlordMapper-data-pipeline`, while Cloud SQL (`landlord-mapper-etl` in `landlord-mapper-texas-triangle`, 2 vCPU / 8 GB PostgreSQL) is currently stopped to save hosting cost and runtime ownership (`#511`) remains open.

Meanwhile, the frontend data access layer (`app/services/landlordService.js`) already isolates UI components from transport details across `fake` fixtures and live HTTP endpoints (`GET /v1/properties/search` and `GET /v1/properties/group/:groupId`). That seam lets the team compare three concrete runtime options without rewriting the search or property-detail UI.

## Option Comparison
| Dimension | Option A: Cloud Run + Cloud SQL (`pg_trgm`) | Option B: PostgreSQL + Elasticsearch | Option C: Local-First Snapshot (SQLite FTS5 / DuckDB on GCS) |
| --- | --- | --- | --- |
| Hosting footprint | Express on Cloud Run + managed Postgres instance (`landlord-mapper-etl`, 2 vCPU / 8 GB) | Managed Postgres + separate Elasticsearch cluster and sync job | Static `.sqlite.gz` (or Parquet/DuckDB) published openly in GitHub Releases (with optional mirror alongside `owners_data_total_supp.csv` in `gs://landlord-mapper-public-data/`) |
| Ongoing cost | Monthly Cloud SQL instance charge (reason it is stopped between sessions) plus Cloud Run | Highest: two stateful managed clusters | `$0/mo` static public hosting on GitHub (or pennies on GCS); local compute runs on organizer machine |
| Multi-token & fuzzy search | Supported in `propertyRepository.js` via `ILIKE` + `pg_trgm` `word_similarity` (`<%`) and `group_assign` B-tree index | Strongest fuzzy/faceted scoring, but requires maintaining index pipelines and schema mappings | FTS5 `unicode61` prefix + cross-field `BM25` ranking, exact SQL filters (`year_built`, `property_units`), and indexed `group_assign` lookups |
| Offline & latency | Requires live internet + woken Cloud Run/SQL; latency subject to cold starts | Requires live internet + two backend hops | Works offline once synced; sub-5ms local queries measured directly against full dataset |
| Freshness / update flow | Re-import CSV into Cloud SQL via `001_create_properties.sql` and `002_finish_import.sql` | Re-import CSV and re-index Elasticsearch | App checks `ETag` / `Last-Modified` on GCS snapshot periodically and downloads updates when stale |
| Best fit | Multi-user web app if Open Austin funds always-on Postgres and assigns `#511` ops owner | High-scale public search across tens of millions of live records | Cost-constrained organizer tool (GATO + Open Austin) synced weekly/monthly from the pipeline |

## Real-Dataset Benchmark (`owners_data_total_supp.csv`)
Measured on 2026-12-14 against the live public snapshot downloaded from `https://storage.googleapis.com/landlord-mapper-public-data/owners_data_total_supp.csv` (`Last-Modified: Fri, 25 Sep 2026 16:58:12 GMT`), using Python 3.12 (`sqlite3` with SQLite `3.53.3` FTS5):

- Source CSV: `203,517,089` bytes (`203.5 MB` / `194.1 MiB`), `68` columns, `257,956` property rows.
- Compact UI/search schema (`25` columns matching `propertyRepository.js` + `situs_zip`, indexed with `properties_fts` using `unicode61` on `situs_pid`, `situs_address`, `owner_name`, `owner_name_scraped`, `corp_business_name` plus B-tree index on `group_assign`):
  - Import CSV into SQLite: `2.66s`
  - Build FTS5 + `group_assign` index + `ANALYZE`: `0.89s` (total build `3.55s`)
  - Gzip compression (`compresslevel=6`): `2.15s`
  - Uncompressed `.sqlite`: `81,498,112` bytes (`81.5 MB` / `77.7 MiB`)
  - Gzipped `.sqlite.gz`: `19,294,793` bytes (`19.3 MB` / `18.4 MiB` — **~90.5% smaller** than the CSV)
- Full 68-column schema (all source CSV columns preserved + same FTS5/group indexes):
  - Import CSV into SQLite: `3.37s`
  - Build indexes + `ANALYZE`: `0.97s` (total build `4.34s`)
  - Gzip compression: `4.43s`
  - Uncompressed `.sqlite`: `239,149,056` bytes (`239.1 MB` / `228.1 MiB`)
  - Gzipped `.sqlite.gz`: `46,271,591` bytes (`46.3 MB` / `44.1 MiB`)

### Measured Warm Query Latencies (`owners_data_total_supp.csv`, `257,956` rows, `LIMIT 25`)
| Query pattern | Local Docker Postgres 17 (`propertyRepository.js` + GIN `pg_trgm`) | Local SQLite 3.53.3 + FTS5 (`25` compact cols) |
| --- | --- | --- |
| Single street keyword (`Congress`) | `160.96 ms` (`25` items) | `3.02 ms` (`25` items) |
| Numeric address token (`2200`) | `149.11 ms` (`25` items) | `0.70 ms` (`25` items) |
| Cross-field address + corp (`6212 AMERICAN`) | `53.93 ms` (`11` items) | `0.55 ms` (`5` items via `6212* AMERICAN*`) |
| Typo query (`Congres` via `<%`) | `52.49 ms` (`25` items) | n/a on prefix-only FTS5 (`unicode61` exact/prefix tokens) |
| Landlord portfolio lookup (`group_assign = '1'`) | `19.56 ms` (`25` items) | `0.05 ms` (`25` items) |

#### Real Docker PostgreSQL Import Findings (2026-12-14)
Testing `001_create_properties.sql`, `import_columns.txt`, `002_finish_import.sql`, and `propertyRepository.js` against a fresh Docker `postgres:17-alpine` instance uncovered two concrete operational details that never appeared in mocked unit tests:

- **CSV encoding (`WIN1252` / non-UTF-8 byte at line 86,314):** `owners_data_total_supp.csv` contains byte sequence `0xc9 0x29` on line `86314`, causing strict UTF-8 `\copy` to fail until `ENCODING 'WIN1252'` is specified. With `WIN1252`, loading `257,956` rows with live `pg_trgm` GIN indexes took `11.90s` + `1.87s` `ANALYZE`.
- **Hosted storage footprint:** Total Postgres database size reached **`311,416,499` bytes (`311.4 MB`)** (`207.8 MB` table + `95.6 MB` across the 7 trigram/B-tree indexes), compared to **`81.5 MB` uncompressed (`19.3 MB` gzipped)** for compact SQLite + FTS5.
- **Zero-server extraction:** The canonical `203.5 MB` CSV is already publicly readable in `gs://landlord-mapper-public-data/owners_data_total_supp.csv`, so verifying Postgres locally or building `.sqlite.gz` snapshots costs **$0** and never requires booting `landlord-mapper-etl` on Cloud SQL.

## Practical Migration & Hybrid Path
1. Keep the `landlordService.js` boundary cleanly separated from Express routes, and keep `backend/` decoupled (`PR #12` / `Texas-LandlordMapper-backend#1`) so server and client lifecycles do not tangle.
2. Verify Tingting's Cloud SQL SQL (`001_create_properties.sql` + `propertyRepository.js`) against real PostgreSQL with `owners_data_total_supp.csv` so the team has apples-to-apples Postgres latency alongside this SQLite benchmark.
3. Evaluate packaging a pipeline build step in `Texas-LandlordMapper-data-pipeline` that emits `properties-compact.sqlite.gz` (~19.3 MB) alongside `owners_data_total_supp.csv` whenever scrapes run.
4. Decide at the Dec 20 sync whether the MVP target is:
   - Hosted Cloud Run + Cloud SQL (`#511` owner + billing plan required), or
   - Local-first desktop/offline-capable native app (Electron/Tauri/local runner or browser WASM+OPFS) pulling `properties-compact.sqlite.gz` periodically from public GitHub Releases (or GCS by `ETag`) — aligning with Open Austin's commitment to publishing public civic data openly at zero server cost.
