---
attention: live
tags:
  - frontend
  - search
  - provenance
  - ui
---

# Frontend Search, Provenance, and UI Tasks

## Background

The UI currently has a single-address search experience and hardcoded/unsupported result values. Tingting's Google Cloud backend branch is merged into the local feature branch for integration work.

## Project Organization

- Active branch: `feature/frontend-search-filter-ui`
- Backend source branch: `origin/feature/google-cloud-backend`
- Project workflows: pinned `project-workflows/` submodule
- Coordination: local records until a forge route is explicitly selected

## Current State Overview

- Tingting's `origin/feature/google-cloud-backend` history is preserved via merge commit on `feature/frontend-search-filter-ui`.
- Cross-field, multi-token ranked search with `limit`/`offset` pagination, landlord-group portfolio lookup (`/v1/properties/group/:groupId`), and Trial Report UI updates (provenance/verification links, separated ownership/agent/ID roles, unit caveats, and unintegrated feed callouts) are implemented and unit-tested with mocked DB and fixture data.
- Live PostgreSQL execution (`001_create_properties.sql` against real Cloud SQL or local Docker Postgres) and human browser QA remain pending.

## To Do

- [x] Add an explicit fake-data development mode that is opt-in and visible in the running UI.
- [x] Route fake, unavailable, loading, no-result, and live API states through `landlordService.js`.
- [x] Replace the field selector with one query across address, property ID, owner name, and legal/entity name.
- [x] Return bounded, relevance-ranked multi-result candidates with pagination from the PostgreSQL API.
- [x] Label each result with its strongest matching field(s) and show candidates before opening a property.
- [x] Replace the meaningful viability presentation with an explicitly unavailable "Not yet defined" state.
- [x] Replace the CRM "0 leads" presentation with "Not yet integrated."
- [x] Add source/freshness/original-record fields (TCAD & Texas Comptroller links) driven by the data contract.
- [x] Clarify recorded owner, scraped owner, legal entity, listed/registered agent, property ID, and landlord group ID separately, and surface other properties sharing `group_assign`.
- [ ] Apply the updated database setup SQL (including `properties_situs_pid_trgm_idx` and `properties_group_assign_idx`) to the live database and verify the SQL against real PostgreSQL.
- [ ] Evaluate PostgreSQL relevance and latency against real searches, and present alternative architectures (Elasticsearch, local-first snapshot) at the next team meeting.
- [ ] Build and test desktop/mobile states in browser QA.
- [ ] Prepare a reviewable branch and PR handoff only after explicit publication authorization.

## Ready for Human QA

- [x] Start `npm run dev:fake` and open `http://landlordmapper.localhost:5173`; verify cross-field queries (`2200`, `2200 Marigold`, `1705 Congress`, `Congres`), synthetic-data banner, multi-result cards, undefined viability treatment, ownership separation, unit caveats, unintegrated feeds, and mobile layout (`390px`).
- [x] Open `2200 Oakwood Lane` and verify that "Other Properties in This Landlord Group" (`GROUP-200`) surfaces `2200 Oakwood Terrace` and `640 East Riverside Drive` and lets you navigate between them.

## Done

- [x] 2026-12-14: Completed human UI QA on `http://landlordmapper.localhost:5173` (desktop and mobile `390px`); signed off on `(i)` info popovers, left-aligned 2-column rows, ToC sidebar, filter/sort controls, landlord-group links, and Texas map-pin icon before sharing PRs.

- [x] 2026-12-12: Added the source-work project-workflows submodule and frontend workflow documentation.
- [x] 2026-12-12: Created `feature/frontend-search-filter-ui`.
- [x] 2026-12-12: Merged `origin/feature/google-cloud-backend` into the feature branch without a merge commit, preserving original commit history.
- [x] 2026-12-12: Added an opt-in fake fixture provider behind `VITE_LANDLORD_MAPPER_DATA_MODE=fake`.
- [x] 2026-12-12: Added fake multi-result selection and visible synthetic-data labeling.
- [x] 2026-12-12: Added "Not yet defined" coverage for viability and "Not yet integrated" coverage for CRM and unintegrated risk/condition feeds.
- [x] 2026-12-12: Added provenance/verification links (TCAD & TX Comptroller), separated ownership/agent/ID fields, unit-count caveats, and landlord-group portfolio lookup (`GET /v1/properties/group/:groupId`).
- [x] 2026-12-12: Implemented multi-token cross-field search with `pg_trgm` `word_similarity` (`<%`) and `limit`/`offset` pagination in backend SQL and fake fixtures.
- [x] 2026-12-13: Added `(i)` info popovers, left-aligned 2-column `InfoRow` layout, sticky ToC sidebar, search-from-results bar, first-pass filter/sort controls, Texas LandlordMapper pin icon, and GATO/Open Austin copy updates in `AboutUs.jsx` and `DataSources.jsx`.
