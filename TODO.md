# Project Work

Use this file as a short map; detailed work belongs in the relevant spike pair.

## Active

- Frontend search, filters, provenance, and de-risked property UI. [Record](docs/active-spikes/frontend-search-provenance.md) · [tasks](docs/active-spikes/frontend-search-provenance.todo.md)

## Ready for Human QA

- Open `http://landlordmapper.localhost:5173` in fake-data mode and test cross-field search (`2200`, `2200 Marigold`, `1705 Congress`, `Congres`), provenance & verification layout, separated ownership/agent/ID roles, unit-count caveats, unintegrated risk/CRM feeds, and the "Other Properties in This Landlord Group" links (`2200 Oakwood Lane` shares `GROUP-200` with `2200 Oakwood Terrace` and `640 East Riverside Drive`).

## Recently Completed

- Merged the Google Cloud backend branch into `feature/frontend-search-filter-ui` without flattening history.
- Added the pinned Project Workflows submodule and frontend routing documentation.
- Added documented fake-data names and the pretty `landlordmapper.localhost:5173` preview URL.
- Implemented multi-token cross-field ranked search with pagination (`limit`/`offset`/`hasMore`) and `word_similarity` typo matching in backend SQL and fake fixtures.
- Implemented Trial Report design updates: provenance & TCAD/Comptroller record links, separated ownership vs. registered agent vs. property/group IDs, unit-count caveats, unintegrated feed treatment, `(i)` info popovers, left-aligned 2-column rows, left ToC sidebar, search-from-results bar, first-pass filter/sort UI, GATO & Open Austin links, and landlord group portfolio lookup (`GET /v1/properties/group/:groupId`).

## Later

- Verify PostgreSQL search SQL in sibling `Texas-LandlordMapper-backend` against a live or Dockerized PostgreSQL instance with imported CSV data, and confirm server-side filter parameters and search architecture (Postgres vs. Elasticsearch vs. local-first snapshot) with the team.
- Review stacked structural proposals (`feature/remove-contact-page`, `feature/structural-decoupling`) and provision the cross-repo Open Austin GitHub Project once authorized.
