# Frontend Spike Workflow

Project frontend work uses `docs/active-spikes/<topic>.md` and `<topic>.todo.md`.

Before implementing search or data-model changes, confirm whether a change belongs in the Express API, the property service, or the React presentation layer. Keep fake-data work isolated from live API behavior.

For human QA, name the route and interaction state clearly. Start the app with `npm run dev` unless live backend verification was explicitly requested.
