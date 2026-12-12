# Google Cloud Backend Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the frontend's direct Supabase browser connection with a tested Cloud Run HTTP API backed by PostgreSQL on Cloud SQL, then migrate the existing `parcel_full` data and cut traffic over safely.

**Architecture:** The React Router frontend calls `GET /v1/properties/search?q=...` using `VITE_API_BASE_URL`. A separate Node.js service in `backend/` validates the query, performs a parameterized PostgreSQL lookup against `parcel_full`, converts the row into the existing UI response shape, and runs on Cloud Run with a Cloud SQL attachment. Database credentials live in Secret Manager; only the public API URL is compiled into the frontend.

**Tech Stack:** React Router 7, Vite, Node.js 20, Express 5, `pg`, Node's built-in test runner, Docker, Google Cloud Run, Cloud SQL for PostgreSQL, Secret Manager, Artifact Registry

---

## Discovery update (2026-11-03)

- Google Cloud project: `landlord-mapper-texas-triangle`.
- Existing Cloud SQL instance: `landlord-mapper-etl` in `us-central1`.
- Engine: PostgreSQL 18.6, Enterprise edition, 2 vCPU, 8 GB, 10 GB SSD.
- Current state: stopped, with 0 B reported storage use. Starting it begins billable compute.
- Source dataset: `gs://landlord-mapper-public-data/owners_data_total_supp.csv` (203,517,089 bytes, 68 columns).
- Implementation now imports the CSV into a `properties` table using `backend/sql/001_create_properties.sql` and `backend/sql/import_columns.txt`; it does not create a second Cloud SQL instance or copy from Supabase.

## File structure

- Create `backend/package.json`: isolated backend scripts and dependencies.
- Create `backend/src/config.js`: validate runtime configuration and construct Cloud SQL/local database settings.
- Create `backend/src/database.js`: create and close the PostgreSQL connection pool.
- Create `backend/src/propertyMapper.js`: convert `parcel_full` rows to the frontend's stable property model.
- Create `backend/src/propertyRepository.js`: parameterized property search query.
- Create `backend/src/app.js`: Express app, CORS policy, health endpoint, search endpoint, and error responses.
- Create `backend/src/server.js`: process startup and graceful shutdown.
- Create `backend/test/propertyMapper.test.js`: mapper behavior tests.
- Create `backend/test/propertyRepository.test.js`: query parameterization tests with a fake database.
- Create `backend/test/app.test.js`: HTTP contract tests with a fake repository.
- Create `backend/Dockerfile`: Cloud Run production image.
- Create `backend/.dockerignore`: exclude local and test artifacts from the image.
- Create `app/lib/api.js`: frontend API URL and JSON request helper.
- Modify `app/services/landlordService.js`: replace the Supabase query with the Cloud Run API call and remove dead commented implementations.
- Delete `app/lib/supabase.js`: remove the browser database client.
- Modify `app/pages/DataSources.jsx`: describe Cloud SQL/Cloud Run instead of Supabase.
- Modify `.env.example`: document `VITE_API_BASE_URL`.
- Modify `package.json` and `package-lock.json`: remove `@supabase/supabase-js`.
- Modify `README.md`: document local two-service development and Google Cloud deployment.

### Task 1: Add backend configuration and database pool

**Files:**
- Create: `backend/package.json`
- Create: `backend/src/config.js`
- Create: `backend/src/database.js`
- Create: `backend/test/config.test.js`

- [ ] **Step 1: Create the backend package manifest**

```json
{
  "name": "texas-landlordmapper-api",
  "private": true,
  "type": "module",
  "engines": { "node": ">=20" },
  "scripts": {
    "dev": "node --watch src/server.js",
    "start": "node src/server.js",
    "test": "node --test"
  },
  "dependencies": {
    "cors": "^2.8.5",
    "express": "^5.1.0",
    "pg": "^8.16.3"
  }
}
```

- [ ] **Step 2: Install and lock backend dependencies**

Run: `npm install --prefix backend`

Expected: `backend/package-lock.json` is created and `npm` exits with status 0.

- [ ] **Step 3: Write failing configuration tests**

Create `backend/test/config.test.js`:

```js
import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config.js';

test('uses DATABASE_URL for local development', () => {
  const config = loadConfig({ DATABASE_URL: 'postgresql://user:pass@localhost/db' });
  assert.equal(config.database.connectionString, 'postgresql://user:pass@localhost/db');
});

test('builds a Cloud SQL unix socket configuration', () => {
  const config = loadConfig({
    INSTANCE_CONNECTION_NAME: 'project:region:instance',
    DB_NAME: 'landlordmapper',
    DB_USER: 'api',
    DB_PASSWORD: 'secret',
  });
  assert.deepEqual(config.database, {
    host: '/cloudsql/project:region:instance',
    database: 'landlordmapper',
    user: 'api',
    password: 'secret',
  });
});

test('rejects incomplete database configuration', () => {
  assert.throws(() => loadConfig({}), /Database configuration is missing/);
});
```

- [ ] **Step 4: Run the test to verify it fails**

Run: `npm test --prefix backend`

Expected: FAIL because `backend/src/config.js` does not exist.

- [ ] **Step 5: Implement configuration and the database pool**

Create `backend/src/config.js`:

```js
function requireValues(env, names) {
  const missing = names.filter((name) => !env[name]?.trim());
  if (missing.length) {
    throw new Error(`Database configuration is missing: ${missing.join(', ')}`);
  }
}

export function loadConfig(env = process.env) {
  let database;
  if (env.DATABASE_URL?.trim()) {
    database = { connectionString: env.DATABASE_URL.trim() };
  } else {
    const names = ['INSTANCE_CONNECTION_NAME', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'];
    requireValues(env, names);
    database = {
      host: `/cloudsql/${env.INSTANCE_CONNECTION_NAME.trim()}`,
      database: env.DB_NAME.trim(),
      user: env.DB_USER.trim(),
      password: env.DB_PASSWORD,
    };
  }

  return {
    port: Number(env.PORT || 8080),
    allowedOrigins: (env.ALLOWED_ORIGINS || 'http://localhost:5173')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    database,
  };
}
```

Create `backend/src/database.js`:

```js
import pg from 'pg';
import { loadConfig } from './config.js';

const { Pool } = pg;
const config = loadConfig();
export const pool = new Pool({ ...config.database, max: 5 });

export function closeDatabase() {
  return pool.end();
}
```

- [ ] **Step 6: Run the tests**

Run: `npm test --prefix backend`

Expected: 3 tests pass.

- [ ] **Step 7: Commit**

```bash
git add backend/package.json backend/package-lock.json backend/src/config.js backend/src/database.js backend/test/config.test.js
git commit -m "feat: add Cloud SQL backend configuration"
```

### Task 2: Add the property repository and response mapper

**Files:**
- Create: `backend/src/propertyMapper.js`
- Create: `backend/src/propertyRepository.js`
- Create: `backend/test/propertyMapper.test.js`
- Create: `backend/test/propertyRepository.test.js`

- [ ] **Step 1: Write mapper and repository tests**

Create `backend/test/propertyMapper.test.js`:

```js
import assert from 'node:assert/strict';
import test from 'node:test';
import { mapProperty } from '../src/propertyMapper.js';

test('maps a parcel_full row to the stable frontend model', () => {
  const result = mapProperty({
    situs_address: '100 Congress Ave',
    owner_name: 'Example Owner LLC',
    group_id: '42',
    eviction_count: 2,
    has_lawsuits: true,
    units: 10,
    propertyProf_YearBuilt: 1980,
  });

  assert.equal(result.address, '100 Congress Ave');
  assert.equal(result.ownership.owner, 'Example Owner LLC');
  assert.equal(result.tenantRisk.evictions, '2 filings');
  assert.equal(result.tenantRisk.lawsuits, 'Yes - Active Records');
  assert.equal(result.conditions.units, 10);
});

test('prefers the first title holder name', () => {
  const result = mapProperty({
    situs_address: '200 Main St',
    owner_name: 'Fallback Owner',
    title_holders: [{ name: 'Recorded Owner' }],
  });
  assert.equal(result.ownership.owner, 'Recorded Owner');
});
```

Create `backend/test/propertyRepository.test.js`:

```js
import assert from 'node:assert/strict';
import test from 'node:test';
import { createPropertyRepository } from '../src/propertyRepository.js';

test('searches with a parameter instead of interpolating user input', async () => {
  const calls = [];
  const db = {
    query: async (...args) => {
      calls.push(args);
      return { rows: [{ situs_address: '100 Congress Ave' }] };
    },
  };
  const repository = createPropertyRepository(db);

  await repository.searchByAddress("Congress' OR true --");

  assert.match(calls[0][0], /ILIKE \$1/);
  assert.equal(calls[0][1][0], "%Congress' OR true --%");
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test --prefix backend`

Expected: FAIL because the mapper and repository modules do not exist.

- [ ] **Step 3: Implement the mapper**

Move the current transformation logic from `app/services/landlordService.js` into `backend/src/propertyMapper.js`, export it as `mapProperty(data)`, preserve every existing fallback, and change the `financials` fallback from `Source: Supabase API` to `Source: Texas LandlordMapper API`.

- [ ] **Step 4: Implement the repository**

Create `backend/src/propertyRepository.js`:

```js
import { mapProperty } from './propertyMapper.js';

export function createPropertyRepository(db) {
  return {
    async searchByAddress(query) {
      const result = await db.query(
        `SELECT *
           FROM parcel_full
          WHERE situs_address ILIKE $1
          ORDER BY situs_address
          LIMIT 1`,
        [`%${query}%`],
      );
      return result.rows[0] ? mapProperty(result.rows[0]) : null;
    },
  };
}
```

- [ ] **Step 5: Run the tests**

Run: `npm test --prefix backend`

Expected: all mapper and repository tests pass.

- [ ] **Step 6: Commit**

```bash
git add backend/src/propertyMapper.js backend/src/propertyRepository.js backend/test/propertyMapper.test.js backend/test/propertyRepository.test.js
git commit -m "feat: add property search repository"
```

### Task 3: Add the HTTP API and production container

**Files:**
- Create: `backend/src/app.js`
- Create: `backend/src/server.js`
- Create: `backend/test/app.test.js`
- Create: `backend/Dockerfile`
- Create: `backend/.dockerignore`

- [ ] **Step 1: Write HTTP contract tests**

Create `backend/test/app.test.js` using a temporary HTTP listener. Cover these exact cases:

```js
import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../src/app.js';

async function withServer(repository, run) {
  const server = createApp({ repository, allowedOrigins: ['http://localhost:5173'] })
    .listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    const { port } = server.address();
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

test('returns readiness from GET /health', async () => {
  await withServer({}, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/health`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: 'ok' });
  });
});

test('requires a non-empty search query', async () => {
  await withServer({}, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/v1/properties/search?q=%20`);
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { error: 'Query must be between 3 and 200 characters.' });
  });
});

test('returns the property result', async () => {
  const property = { address: '100 Congress Ave' };
  const repository = { searchByAddress: async () => property };
  await withServer(repository, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/v1/properties/search?q=Congress`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { data: property });
  });
});

test('returns null when no property matches', async () => {
  const repository = { searchByAddress: async () => null };
  await withServer(repository, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/v1/properties/search?q=Missing`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { data: null });
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test --prefix backend`

Expected: FAIL because `backend/src/app.js` does not exist.

- [ ] **Step 3: Implement the Express app**

Create `backend/src/app.js` with `express.json({ limit: '16kb' })`, `cors` restricted to `allowedOrigins`, `GET /health`, and `GET /v1/properties/search`. Trim `q`, reject lengths outside 3–200 with the exact tested 400 response, return `{ data }` on success, and return `{ error: 'Internal server error.' }` with status 500 after logging unexpected failures.

- [ ] **Step 4: Implement process startup and shutdown**

Create `backend/src/server.js`:

```js
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { closeDatabase, pool } from './database.js';
import { createPropertyRepository } from './propertyRepository.js';

const config = loadConfig();
const app = createApp({
  repository: createPropertyRepository(pool),
  allowedOrigins: config.allowedOrigins,
});
const server = app.listen(config.port, () => {
  console.log(`API listening on port ${config.port}`);
});

async function shutdown(signal) {
  console.log(`Received ${signal}; shutting down.`);
  server.close(async () => {
    await closeDatabase();
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
```

- [ ] **Step 5: Add the production image**

Create `backend/Dockerfile`:

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
ENV NODE_ENV=production
USER node
CMD ["npm", "start"]
```

Create `backend/.dockerignore`:

```text
node_modules
test
.env
npm-debug.log
```

- [ ] **Step 6: Verify tests and container startup behavior**

Run: `npm test --prefix backend`

Expected: all tests pass.

Run: `docker build -t landlordmapper-api:test backend`

Expected: image builds successfully. A runtime database configuration is intentionally required when the container starts.

- [ ] **Step 7: Commit**

```bash
git add backend/src/app.js backend/src/server.js backend/test/app.test.js backend/Dockerfile backend/.dockerignore
git commit -m "feat: expose property search API"
```

### Task 4: Switch the frontend from Supabase to the API

**Files:**
- Create: `app/lib/api.js`
- Modify: `app/services/landlordService.js`
- Delete: `app/lib/supabase.js`
- Modify: `.env.example`
- Modify: `package.json`
- Modify: `package-lock.json`
- Modify: `app/pages/DataSources.jsx`

- [ ] **Step 1: Add the API helper**

Create `app/lib/api.js`:

```js
const apiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/$/, '');

if (!apiBaseUrl) {
  throw new Error('Missing VITE_API_BASE_URL. Add it to .env.local.');
}

export async function getJson(path, { signal } = {}) {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || `API request failed with status ${response.status}.`);
  }

  return response.json();
}
```

- [ ] **Step 2: Replace the Supabase service implementation**

Replace `app/services/landlordService.js` with:

```js
import { getJson } from '../lib/api';

export async function searchPropertyData(query, options = {}) {
  const normalizedQuery = query?.trim();
  if (!normalizedQuery) return null;

  const search = new URLSearchParams({ q: normalizedQuery });
  const response = await getJson(`/v1/properties/search?${search}`, options);
  return response.data;
}
```

- [ ] **Step 3: Remove the Supabase browser dependency**

Run: `npm uninstall @supabase/supabase-js`

Delete `app/lib/supabase.js`.

- [ ] **Step 4: Update public configuration and data-source copy**

Replace `.env.example` with:

```dotenv
VITE_API_BASE_URL=http://localhost:8080
```

Change the Supabase paragraph in `app/pages/DataSources.jsx` to state that property records are stored in PostgreSQL on Google Cloud SQL and served through the Texas LandlordMapper API on Cloud Run.

- [ ] **Step 5: Verify the frontend build**

Run: `cp .env.example .env.local && npm run build`

Expected: React Router production build succeeds without importing Supabase.

Run: `rg -n "supabase|VITE_SUPABASE" app .env.example package.json`

Expected: no matches.

- [ ] **Step 6: Commit**

```bash
git add app/lib/api.js app/services/landlordService.js app/pages/DataSources.jsx .env.example package.json package-lock.json
git rm app/lib/supabase.js
git commit -m "feat: use Google Cloud property API"
```

### Task 5: Provision Google Cloud and migrate the PostgreSQL data

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Select the project and enable required APIs**

Run after `gcloud auth login` and `gcloud config set project YOUR_EXISTING_GCP_PROJECT_ID`:

```bash
gcloud services enable run.googleapis.com sqladmin.googleapis.com secretmanager.googleapis.com artifactregistry.googleapis.com cloudbuild.googleapis.com
```

Expected: all operations finish successfully in the selected project.

- [ ] **Step 2: Create the regional resources**

Use `us-central1` consistently for the first deployment:

```bash
gcloud sql instances create landlordmapper-db --database-version=POSTGRES_16 --region=us-central1 --cpu=1 --memory=3840MiB --storage-type=SSD --storage-size=20GB
gcloud sql databases create landlordmapper --instance=landlordmapper-db
gcloud artifacts repositories create landlordmapper --repository-format=docker --location=us-central1
```

Expected: the Cloud SQL instance, database, and Artifact Registry repository are created.

- [ ] **Step 3: Create the API database user and secret**

Generate one password locally, use it for the Cloud SQL user, and upload the same value to Secret Manager without writing it to the repository:

```bash
read -s "DB_PASSWORD_VALUE?Cloud SQL API password: "
gcloud sql users create landlordmapper-api --instance=landlordmapper-db --password="$DB_PASSWORD_VALUE"
printf %s "$DB_PASSWORD_VALUE" | gcloud secrets create landlordmapper-db-password --data-file=-
unset DB_PASSWORD_VALUE
```

Expected: the database user and secret are created.

- [ ] **Step 4: Export Supabase and import Cloud SQL**

Obtain the direct PostgreSQL connection string from the Supabase project settings and place it in `SUPABASE_DB_URL` only for the current shell. Obtain the target connection string through the Cloud SQL Auth Proxy, then migrate with custom-format `pg_dump`/`pg_restore`:

```bash
pg_dump "$SUPABASE_DB_URL" --format=custom --no-owner --no-acl --file=/tmp/landlordmapper.dump
cloud-sql-proxy "$(gcloud sql instances describe landlordmapper-db --format='value(connectionName)')" --port=5433
```

In a second terminal, with `DB_PASSWORD_VALUE` set to the password created in Step 3:

```bash
PGPASSWORD="$DB_PASSWORD_VALUE" pg_restore --host=127.0.0.1 --port=5433 --username=landlordmapper-api --dbname=landlordmapper --no-owner --no-acl --exit-on-error /tmp/landlordmapper.dump
```

Expected: restore exits successfully. If the source includes Supabase-managed schemas, repeat the dump with explicit application schemas/tables so `parcel_full` and all of its view dependencies are included but `auth`, `storage`, `realtime`, and extension-owned objects are excluded.

- [ ] **Step 5: Verify migrated records before deploying**

Run through the same Auth Proxy connection:

```bash
PGPASSWORD="$DB_PASSWORD_VALUE" psql --host=127.0.0.1 --port=5433 --username=landlordmapper-api --dbname=landlordmapper --command="SELECT COUNT(*) FROM parcel_full;"
PGPASSWORD="$DB_PASSWORD_VALUE" psql --host=127.0.0.1 --port=5433 --username=landlordmapper-api --dbname=landlordmapper --command="SELECT situs_address FROM parcel_full WHERE situs_address IS NOT NULL LIMIT 5;"
```

Expected: the count matches Supabase and five recognizable addresses are returned.

- [ ] **Step 6: Document local development and migration operations**

Add to `README.md`:

- frontend setup with `VITE_API_BASE_URL=http://localhost:8080`;
- backend setup with a local `DATABASE_URL`, `ALLOWED_ORIGINS=http://localhost:5173`, `npm install --prefix backend`, and `npm run dev --prefix backend`;
- the `/health` and `/v1/properties/search?q=` endpoints;
- the Cloud SQL export/import and verification commands above;
- the rule that database passwords belong in Secret Manager, never `VITE_*` variables.

- [ ] **Step 7: Commit**

```bash
git add README.md
git commit -m "docs: add Google Cloud migration runbook"
```

### Task 6: Deploy, smoke-test, and cut over

**Files:**
- No repository file changes required.

- [ ] **Step 1: Build the backend image in Google Cloud**

Run from the repository root:

```bash
gcloud builds submit backend --tag=us-central1-docker.pkg.dev/$(gcloud config get-value project)/landlordmapper/api:initial
```

Expected: Cloud Build completes and pushes the image.

- [ ] **Step 2: Create the runtime identity and grant least-privilege access**

```bash
gcloud iam service-accounts create landlordmapper-api --display-name="LandlordMapper API"
gcloud projects add-iam-policy-binding $(gcloud config get-value project) --member="serviceAccount:landlordmapper-api@$(gcloud config get-value project).iam.gserviceaccount.com" --role=roles/cloudsql.client
gcloud secrets add-iam-policy-binding landlordmapper-db-password --member="serviceAccount:landlordmapper-api@$(gcloud config get-value project).iam.gserviceaccount.com" --role=roles/secretmanager.secretAccessor
```

Expected: the service account can connect to Cloud SQL and read only the required secret.

- [ ] **Step 3: Deploy the public read-only API**

```bash
gcloud run deploy landlordmapper-api \
  --image=us-central1-docker.pkg.dev/$(gcloud config get-value project)/landlordmapper/api:initial \
  --region=us-central1 \
  --service-account=landlordmapper-api@$(gcloud config get-value project).iam.gserviceaccount.com \
  --add-cloudsql-instances=$(gcloud sql instances describe landlordmapper-db --format='value(connectionName)') \
  --set-env-vars=DB_NAME=landlordmapper,DB_USER=landlordmapper-api,INSTANCE_CONNECTION_NAME=$(gcloud sql instances describe landlordmapper-db --format='value(connectionName)'),ALLOWED_ORIGINS=http://localhost:5173 \
  --set-secrets=DB_PASSWORD=landlordmapper-db-password:1 \
  --allow-unauthenticated
```

Expected: Cloud Run reports a service URL.

- [ ] **Step 4: Smoke-test health and a known address**

```bash
API_URL=$(gcloud run services describe landlordmapper-api --region=us-central1 --format='value(status.url)')
curl --fail "$API_URL/health"
curl --fail --get "$API_URL/v1/properties/search" --data-urlencode "q=Congress"
```

Expected: health returns `{"status":"ok"}` and search returns `{"data":...}`.

- [ ] **Step 5: Configure the deployed frontend and API CORS together**

Set the frontend build-time variable `VITE_API_BASE_URL` to `API_URL`. Once the frontend's production origin is known, update Cloud Run without deleting its other variables:

```bash
gcloud run services update landlordmapper-api --region=us-central1 --update-env-vars=ALLOWED_ORIGINS=https://YOUR_FRONTEND_ORIGIN
```

Expected: a browser request from the production frontend succeeds and requests from unrelated origins do not receive an allow-origin header.

- [ ] **Step 6: Perform the cutover checklist**

Verify all of the following before removing the Supabase project:

- the frontend search returns the same result for at least five representative addresses;
- an unknown address returns the existing no-result UI;
- an API failure displays the existing error state;
- Cloud Run logs contain no database connection or CORS errors;
- Cloud SQL row counts match the source;
- the data ingestion pipeline writes to Cloud SQL or has a separately approved migration plan;
- Supabase remains read-only and recoverable during the rollback window.

- [ ] **Step 7: Roll back if validation fails**

Rebuild/redeploy the preceding frontend revision that still uses the Supabase variables. Do not delete Supabase or its backups until the new ingestion path and production search have remained healthy for the agreed rollback window.

## Self-review

- Spec coverage: frontend adapter, API, database access, tests, container, secrets, data migration, deployment, verification, cutover, and rollback are covered.
- Boundary check: the separate data-collection repository is not modified here; its Cloud SQL writer change must be planned once its schema and current ingestion jobs are inspected.
- Type consistency: the API returns `{ data: PropertyModel | null }`, and the frontend reads exactly `response.data`.
- Security check: SQL is parameterized, database credentials are server-only, CORS is allow-listed, and the Cloud Run identity has only Cloud SQL Client and secret access.
