# Cross-Repo GitHub Project Lifecycle

This document adapts the `setup-project-workflows` Team Kanban profile for cross-repository tracking across the three active Texas LandlordMapper repositories (`Texas-LandlordMapper-data-pipeline`, `Texas-LandlordMapper-app`, and `Texas-LandlordMapper-design`; historical `Texas-LandlordMapper-backend` extraction retired per the 2026-12-20 runtime decision). Installing this document and `.github/` templates enables live Project `#12` automation once configured tokens/IDs are enabled.

Issues own shared discussion, tracking, and acceptance criteria and serve as the shared board cards across repositories; PRs are discrete review and integration points. Several PRs across repositories (for example, a backend API change and a paired frontend UI change) may reference the same tracking issue using descriptive references (`Refs <owner>/<repo>#<number>`) so partial merges leave unfinished acceptance open.

| Stage | Starting meaning |
| --- | --- |
| Backlog | Captured work awaiting prioritization. |
| Upcoming | Selected for the next sprint or sync cycle. |
| On Deck | Ready to start with clear scope and dependencies. |
| Active | Work in progress. |
| Blocked | Waiting on an identified dependency or decision. |
| Done | Shared outcome meets acceptance criteria. |

## Selected transitions

- New issues enter `Backlog`; explicitly reopened issues return to `Backlog` unless an enabled blocker applies.
- Completed closes move existing cards to `Done`. Deliberate terminal stages and cancelled closes are preserved.
- Label blocking and dependency blocking remain independent; clearing one signal does not clear the other.
- Board-driven reopening defaults to `false` initially, with a 600-second fresh-close guard and 15-minute reconciliation schedule if enabled later.

## Setup record (pending provisioning)

- **Scope:** Open Austin organization project (#12) tracking `Texas-LandlordMapper-data-pipeline`, `Texas-LandlordMapper-app`, and `Texas-LandlordMapper-design`.
- **Status:** Templates installed locally; `PW_AUTOMATION_ENABLED` and `PW_NATIVE_SETTINGS_VERIFIED` are unset/disabled until the board IDs, status field/option IDs, and GitHub App or project token are configured and native workflows are manually verified.
