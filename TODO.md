# Project Work

Use this file as a short map; detailed work belongs in the relevant spike pair.

## Active

- Frontend search, filters, provenance, and de-risked property UI. [Record](docs/active-spikes/frontend-search-provenance.md) · [tasks](docs/active-spikes/frontend-search-provenance.todo.md)

## Ready for Human QA

- Signed off on fake-data preview UI (`http://landlordmapper.localhost:5173`, desktop and mobile `390px`) on 2026-12-14; ready for pre-meeting architecture benchmarking and PR review prep.

## Recently Completed

- Merged the Google Cloud backend branch into `feature/frontend-search-filter-ui` without flattening history.
- Added the pinned Project Workflows submodule and frontend routing documentation.
- Added documented fake-data names and the pretty `landlordmapper.localhost:5173` preview URL.
- Implemented multi-token cross-field ranked search with pagination (`limit`/`offset`/`hasMore`) and `word_similarity` typo matching in backend SQL and fake fixtures.
- Implemented Trial Report design updates: provenance & TCAD/Comptroller record links, separated ownership vs. registered agent vs. property/group IDs, unit-count caveats, unintegrated feed treatment, `(i)` info popovers, left-aligned 2-column rows, left ToC sidebar, search-from-results bar, first-pass filter/sort UI, GATO & Open Austin links, and landlord group portfolio lookup (`GET /v1/properties/group/:groupId`).

## Later

- Ship static GitHub Pages MVP backed by periodic compressed SQLite snapshots (PR `#15` on `main`), after renaming this repository to `Texas-LandlordMapper-app` and retiring the standalone `-backend` repo.
- Follow up with Tingting on adding Group ID matching to the unified search (showing both address/owner/entity and group matches with post-search filters rather than a separate dropdown, as its own PR) and with Kevin/Adrian on pipeline `.sqlite.gz` publishing and cross-repo [Project #12](https://github.com/orgs/open-austin/projects/12) tracking.
