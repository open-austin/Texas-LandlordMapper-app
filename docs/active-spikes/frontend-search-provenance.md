---
attention: live
tags:
  - frontend
  - search
  - provenance
  - ui
---

# Frontend Search, Provenance, and UI

## Purpose

Build a first-pass frontend that lets a person search for a property and inspect a property-oriented overview without presenting unverified values as facts.

The integration target is Tingting's Google Cloud backend branch. Its merge is part of the implementation history, not a replacement of her branch. The branch should remain reviewable as original commits plus the target branch's merge result.

## Product decisions

- Property overview remains the primary view.
- Search starts with address, property ID, owner name, and legal/entity name.
- Building-year and group-size filter controls wait until the team agrees on grouping semantics and filter UX.
- Other properties controlled by the same landlord or group are queried via `GET /v1/properties/group/:groupId` using `group_assign`, with an explicit caveat that derived clusters may omit or over-group records.
- The `75` viability score is not meaningful and must display "Not yet defined."
- Unintegrated feeds (code complaints, inspections, evictions, lawsuits, rent increases, and CRM leads) must display "Not yet integrated" rather than claiming zero or unavailable findings.
- Fake development data is only for local UI iteration. It must not appear in production configuration.

## Search model

Search is one query across address, parcel/property ID, owner names (including scraped names), and legal-entity names. The UI does not ask the user to choose a field. Queries are tokenized so multi-word and cross-field searches (such as street number + owner name) match and rank together, using exact ID/address/entity/owner matches first, then prefix, multi-token cross-field matches, and PostgreSQL `pg_trgm` `word_similarity` (`<%`) for typos. The API supports `limit` (default 25, max 50) and `offset` pagination (`{ data, pagination: { limit, offset, hasMore } }`) and identifies the field or fields that produced each match.

PostgreSQL is the initial search implementation because it is already the authoritative data store and the schema provisions `pg_trgm` and `group_assign` indexes. Elasticsearch (or a local-first static snapshot with SQLite FTS5 / DuckDB) remain concrete alternatives to discuss with the team if measured relevance, latency, or hosting costs warrant switching. Search ranking is explicit and should be evaluated against real examples rather than treated as inherently "intelligent."

For the initial UI:

1. Enter and submit a query.
2. Show loading feedback.
3. Show all returned candidates in relevance order, including their best-match field.
4. Open a property-oriented detail view after the user selects a candidate.
5. Preserve the original query and allow return-to-search.

For fake-data development:

- Use a local fixture provider behind the existing property service.
- Make `VITE_LANDLORD_MAPPER_DATA_MODE=fake` an explicit opt-in.
- Do not infer live API availability from fake fixture success.
- Keep fixture records visibly synthetic.
- Use `http://landlordmapper.localhost:5173` as the local preview name.
- Search all fixture fields and rank them using the same exact/prefix/substring
  priorities as the live API.

Documented fake-data test values:

| Address | Property ID | Owner | Legal entity |
| --- | --- | --- | --- |
| 1200 Cypress Avenue | AUS-1001 | Cedar Grove Holdings | Cedar Grove Holdings LLC |
| 2200 Oakwood Lane | AUS-1002 | Marigold Residential | Marigold Residential Properties LLC |
| 2200 Oakwood Court | AUS-1007 | Pecan Grove Properties | Pecan Grove Properties LLC |
| 2200 Oakwood Terrace | AUS-1008 | Oakwood Terrace Holdings | Oakwood Terrace Holdings LLC |
| 640 East Riverside Drive | AUS-1003 | Riverside Pine Partners | Riverside Pine Partners LP |
| 1705 South Congress Avenue | AUS-1004 | Congress Street Community Ventures | Congress Street Community Ventures LLC |
| 3101 Manor Road | AUS-1005 | Manor Road Homes | Manor Road Homes LLC |
| 900 West 12th Street | AUS-1006 | West Twelve Apartments | West Twelve Apartments LLC |

## Provenance and uncertainty

The UI should distinguish:

- the current displayed field;
- the source or source category;
- its freshness/update date;
- whether it comes from a primary or secondary record;
- direct linkable records;
- unknown or unavailable values.

Do not claim appraisal/comptroller verification or real unit counts until the data contract supplies those records and counts.

## Implementation boundaries

- `app/services/landlordService.js` owns provider/data normalization.
- `app/lib/api.js` owns Cloud API transport.
- React components own presentation, loading, errors, and accessible interaction states.
- `backend/` owns API/data contracts and database access.
- The design repository holds the visual reference and is not application code.

## Related work

- [December 6 meeting](/Users/aslan/My%20Drive/LifeOS/open-austin/meeting-notes/2026-12-06-landlord-mapper-sync.md)
- [October 25 Trial Report meeting](/Users/aslan/My%20Drive/LifeOS/open-austin/meeting-notes/2026-10-25-landlord-mapper-sync.md)
- [Frontend repository](/Users/aslan/work/LandlordMapper/Texas-LandlordMapper-frontend)
- [Design repository](/Users/aslan/work/LandlordMapper/Texas-LandlordMapper-design)
