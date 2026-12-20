# Texas LandlordMapper App

Web application for Texas LandlordMapper, built with React Router and designed for static GitHub Pages delivery with compressed SQLite data snapshots (and fake local fixtures for UI development).

Related repositories: [data pipeline](https://github.com/open-austin/Texas-LandlordMapper) · [design](https://github.com/open-austin/Texas-LandlordMapper-design).

## Features

- 🚀 Server-side rendering
- ⚡️ Hot Module Replacement (HMR)
- 📦 Asset bundling and optimization
- 🔄 Data loading and mutations
- 🎉 TailwindCSS for styling
- 📖 [React Router docs](https://reactrouter.com/)

## Getting Started

### Installation

Install the dependencies:

```bash
npm install
```

To select a local source explicitly, use fake UI fixtures, a static compressed SQLite snapshot, or an optional custom HTTP API endpoint:

```bash
# Static compressed SQLite snapshot (MVP runtime)
VITE_LANDLORD_MAPPER_DATA_MODE=sqlite
VITE_SQLITE_URL=/data/properties-compact.sqlite.gz

# Optional HTTP API endpoint (if running an external API server)
VITE_API_BASE_URL=http://localhost:8080
VITE_LANDLORD_MAPPER_DATA_MODE=live

# Local UI-only development fixtures
VITE_LANDLORD_MAPPER_DATA_MODE=fake
```

The fake-data mode is for interface development only. It must not be enabled in production and synthetic records must be visibly labeled in the UI.

### Development

Copy the frontend environment file and start the frontend with HMR:

```bash
cp .env.example .env.local
npm run dev
```

For the synthetic-data first pass, use the dedicated script:

```bash
npm run dev:fake
```

Your application will be available at `http://landlordmapper.localhost:5173`.

Per the 2026-12-20 team sync decision, the MVP removes the always-on Express/Cloud SQL backend server in favor of static GitHub Pages hosting consuming periodic compressed SQLite snapshots built from `owners_data_total_supp.csv`. The `landlordService.js` adapter still supports `VITE_API_BASE_URL` if an external API (`GET /health`, `GET /v1/properties/search`, `GET /v1/properties/group/:groupId`) is run later.

### Fake-data test values

When `VITE_LANDLORD_MAPPER_DATA_MODE=fake` is enabled, use these clearly synthetic
records:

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

Try partial addresses such as `Cypress`, property IDs such as `AUS-1003`, group IDs such as `200` or `GROUP-200`, owner names such as `Marigold`, and legal entities such as `Manor Road Homes LLC`. Use the search scope dropdown (`All fields`, `Address`, `Property ID`, `Group ID`, `Owner / Entity`) or search across all fields together.
The query `2200` returns the three Oakwood fixture candidates.

## Building for Production

Create a production build:

```bash
npm run build
```

## Deployment

### GitHub Pages & Static SQLite Snapshots

The GitHub Pages workflow builds a static frontend (`npm run build:pages`) with prerendered routes backed by periodic compressed SQLite snapshots (`properties-compact.sqlite.gz`) packaged from `Texas-LandlordMapper-data-pipeline`'s public `owners_data_total_supp.csv` export, so no live database server or API secrets are required.

1. In **Settings → Pages**, set the source to **GitHub Actions**.
2. From the default branch, run the **GitHub Pages** workflow manually (or locally build a snapshot with `python3 scripts/build-sqlite-snapshot.py --input owners_data_total_supp.csv --output public/data/properties-compact.sqlite.gz`).
3. Open the published site, run a search (by address, property ID, group ID, owner, or legal entity), and reload the `/results` URL before pointing any custom subdomain at GitHub Pages.

Pull requests build the static site using a small fixture SQLite snapshot for validation without downloading the full 203 MB CSV or publishing the site.

### Docker Deployment

To build and run using Docker:

```bash
docker build -t my-app .

# Run the container
docker run -p 3000:3000 my-app
```

The containerized application can be deployed to any platform that supports Docker, including:

- AWS ECS
- Google Cloud Run
- Azure Container Apps
- Digital Ocean App Platform
- Fly.io
- Railway

### DIY Deployment

If you're familiar with deploying Node applications, the built-in app server is production-ready.

Make sure to deploy the output of `npm run build`

```
├── package.json
├── package-lock.json (or pnpm-lock.yaml, or bun.lockb)
├── build/
│   ├── client/    # Static assets
│   └── server/    # Server-side code
```

## Styling

This template comes with [Tailwind CSS](https://tailwindcss.com/) already configured for a simple default starting experience. You can use whatever CSS framework you prefer.

---

Built with ❤️ using React Router.
