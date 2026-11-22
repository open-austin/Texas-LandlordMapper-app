import pg from 'pg';

const { Pool } = pg;

export function createDatabasePool(databaseConfig) {
  return new Pool({ ...databaseConfig, max: 5 });
}
