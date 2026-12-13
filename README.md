# Texas LandlordMapper frontend

Frontend for Texas LandlordMapper, built with React Router.

Related repositories: [data pipeline](https://github.com/open-austin/Texas-LandlordMapper) · [backend](https://github.com/open-austin/Texas-LandlordMapper-backend) · [design](https://github.com/open-austin/Texas-LandlordMapper-design).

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

The frontend expects the property API at `VITE_API_BASE_URL` (served by the sibling `Texas-LandlordMapper-backend` repository). Start the backend API from that repository, then point `VITE_API_BASE_URL` at `http://localhost:8080`.

Expected API endpoints:

- `GET /health`
- `GET /v1/properties/search?q=Congress&limit=25&offset=0`
- `GET /v1/properties/group/:groupId?limit=25&offset=0`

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

Backend database schema, Cloud SQL CSV import instructions, and Cloud Run configuration live in the sibling `Texas-LandlordMapper-backend` repository. Never put database credentials in a `VITE_*` variable; Vite variables are included in browser assets.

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
