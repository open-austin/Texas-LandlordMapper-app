import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config.js';

test('uses DATABASE_URL for local development', () => {
  const config = loadConfig({
    DATABASE_URL: 'postgresql://user:pass@localhost/db',
  });
  assert.equal(
    config.database.connectionString,
    'postgresql://user:pass@localhost/db',
  );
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
