# Texas LandlordMapper frontend

Frontend for Texas LandlordMapper, built with React Router.

Related repositories: [data collection and processing](https://github.com/open-austin/Texas-LandlordMapper) · [design](https://github.com/open-austin/Texas-LandlordMapper-design).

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

To select a local source explicitly, use the Google Cloud API or opt into synthetic UI fixtures:

```bash
# Live or deployed API
VITE_API_BASE_URL=http://localhost:3001
VITE_LANDLORD_MAPPER_DATA_MODE=live

# Local frontend-only development fixtures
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

The frontend expects the property API at `VITE_API_BASE_URL`. To run the API
locally, provide a PostgreSQL connection string and start the isolated backend:

```bash
npm install --prefix backend
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/landlordmapper \
ALLOWED_ORIGINS=http://landlordmapper.localhost:5173 \
npm run dev --prefix backend
```

The API is available at `http://localhost:8080`:

- `GET /health`
- `GET /v1/properties/search?q=Congress&limit=25&offset=0`
- `GET /v1/properties/group/:groupId?limit=25&offset=0`

Property search checks address, property ID, owner names (including scraped names), and legal-entity names together across multi-token queries. Results are ranked with exact IDs and addresses first, then prefix, cross-field token matches, and PostgreSQL `pg_trgm` word similarity for typos. Search and group endpoints return paginated candidates (`limit` up to 50, `offset`, `hasMore`), and each search result includes the field or fields that produced its strongest match. The database setup SQL creates the required `pg_trgm` and `group_assign` indexes.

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

Try partial addresses such as `Cypress`, property IDs such as `AUS-1003`,
owner names such as `Marigold`, and legal entities such as `Manor Road Homes LLC`.
Search automatically checks all four kinds of values; there is no field selector.
The query `2200` returns the three Oakwood fixture candidates.

## Building for Production

Create a production build:

```bash
npm run build
```

## Deployment

### Google Cloud backend

The target Google Cloud resources are:

- Project: `landlord-mapper-texas-triangle`
- Cloud SQL instance: `landlord-mapper-etl`
- Region: `us-central1`
- Database: `landlordmapper`
- Source: `gs://landlord-mapper-public-data/owners_data_total_supp.csv`

The source CSV is mapped to `backend/sql/001_create_properties.sql`. All import
columns are initially stored as text so `NA` and mixed-format source fields do
not abort the import; the API normalizes the selected values.

Starting the stopped Cloud SQL instance begins billable compute. After approving
that cutover step, run these commands in Cloud Shell:

```bash
gcloud config set project landlord-mapper-texas-triangle
gcloud sql instances patch landlord-mapper-etl --activation-policy=ALWAYS
gcloud sql databases create landlordmapper --instance=landlord-mapper-etl
```

Apply `backend/sql/001_create_properties.sql` to the `landlordmapper` database
using Cloud SQL Studio or `psql`, then import the public CSV:

```bash
gcloud sql import csv landlord-mapper-etl \
  gs://landlord-mapper-public-data/owners_data_total_supp.csv \
  --database=landlordmapper \
  --table=properties \
  --columns="$(tr -d '\n' < backend/sql/import_columns.txt)"
```

The source has a header row. Apply `backend/sql/002_finish_import.sql` after the
import to remove that row and refresh query statistics.

Cloud Run must receive these server-side settings:

- `INSTANCE_CONNECTION_NAME=landlord-mapper-texas-triangle:us-central1:landlord-mapper-etl`
- `DB_NAME=landlordmapper`
- `DB_USER=landlordmapper-api`
- `DB_PASSWORD` from Secret Manager
- `ALLOWED_ORIGINS` set to the deployed frontend origin

Never put database credentials in a `VITE_*` variable; Vite variables are
included in browser assets.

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
