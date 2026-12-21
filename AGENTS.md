# Agent Instructions

This repository contains the Texas LandlordMapper React Router web application (`Texas-LandlordMapper-app`). Per the 2026-12-20 sync consensus, the Express/Cloud SQL server (`backend/`) is retired from the static MVP in favor of GitHub Pages hosting with periodic compressed SQLite snapshots generated from the data pipeline (Tingting's prior Cloud SQL backend commits remain preserved in branch history on `feature/google-cloud-backend`, `#10`, and `#11`).

## Workflow source

Use the pinned [Project Workflows](project-workflows/README.md) collection at the exact parent gitlink revision. Read [docs/workflow.toml](docs/workflow.toml) and use [run-project-spike](project-workflows/run-project-spike/SKILL.md) for scoped implementation work.

For GitHub coordination, use [coordinate-project-contribution](project-workflows/coordinate-project-contribution/SKILL.md). The repository's coordination mode is local until a separate forge route is selected. Do not create or change issues, pull requests, boards, or merge shared work without the user's explicit authorization.

Preserve commit history. Prefer merges and targeted commits over squash, rebase, reset, or history rewriting. Never rewrite Tingting's `feature/google-cloud-backend` branch. Never push unless the user explicitly approves that push.

## Frontend work

- Keep the frontend independent from the backend data provider through `app/services/landlordService.js`.
- Default runtime mode is `sqlite` (loading `/data/properties-compact.sqlite.gz`); setting `VITE_API_BASE_URL` selects the external HTTP API (`live`) unless overridden by `VITE_LANDLORD_MAPPER_DATA_MODE`. Missing snapshot or API configuration must produce a clear unavailable-state message, not a silent fallback.
- Development fake data (`npm run dev:fake`) is for isolated UI work only and must be visually distinguishable from real data. The fake-data mode must not affect production builds or send fake records through production search.
- Search is property-oriented. It may match address, property ID, owner name, or legal/entity name, but its UI copy must not imply that each record is validated.
- Multi-result search and year/group filters require backend support. Do not promise those controls until the API exposes bounded, real data.
- Undefined viability must be visibly marked "Not yet defined." It must not present `75` as a meaningful score.
- CRM-dependent values must be visibly marked "Not yet integrated." Do not present synthetic zero-lead values as real data.
- Add source, freshness, owner/manager, and original-record context only when its data contract is known. Avoid unsupported certainty.

## Validation

Run the smallest relevant checks before and after changes:

- `npm install` or `npm ci` when dependencies changed or were not installed.
- `npm run build`
- `npm test` if tests exist.
- `npm run dev` for browser QA against the local compressed SQLite snapshot (`npm run snapshot:full` builds it from the public GCS CSV).

Review the full scoped diff, package-lock changes, and generated files. Do not commit credentials or `.env.local` values.

## Documentation

- `TODO.md` is the active-work index.
- `docs/active-spikes/` holds paired conceptual and task records.
- `docs/scratch/` holds provisional notes.
- `docs/archive/` holds closed or superseded records.
