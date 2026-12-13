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

- Backend integration merge stopped before a merge commit; repository history is currently preserved in merge state.
- Pinned workflow setup is in progress.
- Existing frontend and branch builds have not yet been verified in this workstream.

## To Do

- [ ] Add an explicit fake-data development mode that is opt-in and visible in the running UI.
- [ ] Route fake, unavailable, loading, no-result, and live API states through `landlordService.js`.
- [ ] Build an advanced first-pass search control for address, property ID, owner name, and legal/entity name.
- [ ] Add a multi-result or clearly staged single-result experience without claiming unsupported backend pagination.
- [ ] Replace the meaningful viability presentation with an explicitly unavailable "Not yet defined" state.
- [ ] Replace the CRM "0 leads" presentation with "Not yet integrated."
- [ ] Add source/freshness/original-record fields only when the data contract supplies them.
- [ ] Clarify property owner, legal entity, management company, and owner/group identifier separately.
- [ ] Extend the backend API and repository for bounded multi-result search before adding year and group-size filtering.
- [ ] Check whether Elasticsearch or a different search engine is needed after evaluating PostgreSQL trigram indexes and actual result-size requirements.
- [ ] Build and test desktop/mobile states.
- [ ] Prepare a reviewable branch and PR handoff only after explicit publication authorization.

## Ready for Human QA

- [ ] Start `VITE_LANDLORD_MAPPER_DATA_MODE=fake npm run dev` and open `http://landlordmapper.localhost:5173`; verify the search modes, fake names, synthetic-data banner, multi-result cards, undefined viability treatment, CRM unavailable treatment, and mobile layout.
- [ ] Enter `2200` and verify that Oakwood Lane, Oakwood Court, and Oakwood Terrace appear as separate potential matches before selecting one.

## Done

- [x] 2026-12-12: Added the source-work project-workflows submodule and frontend workflow documentation.
- [x] 2026-12-12: Created `feature/frontend-search-filter-ui`.
- [x] 2026-12-12: Merged `origin/feature/google-cloud-backend` into the feature branch without a merge commit, preserving original commit history.
- [x] 2026-12-12: Added an opt-in fake fixture provider behind `VITE_LANDLORD_MAPPER_DATA_MODE=fake`.
- [x] 2026-12-12: Added search mode controls for address, property ID, owner, legal entity, and all fields.
- [x] 2026-12-12: Added fake multi-result selection and visible synthetic-data labeling.
- [x] 2026-12-12: Added "Not yet defined" coverage for viability and "Not yet integrated" coverage for CRM data.
- [x] 2026-12-12: Added a provenance block and separated legal/entity and owner fields in the result model.
- [x] 2026-12-12: Verified `npm run build` with fake-data mode and all 11 backend tests.
- [x] 2026-12-12: Replaced placeholder fixture names and IDs with documented Austin-style synthetic test records.
- [x] 2026-12-12: Added `npm run dev:fake` and the `landlordmapper.localhost:5173` local preview name.
- [x] 2026-12-12: Verified the fake-data build, `.localhost` hostname, and address/property-ID fixture routes.
- [x] 2026-12-12: Changed partial address searches to show a potential-match list before opening a property. Verified `2200` returns three synthetic Oakwood candidates.
