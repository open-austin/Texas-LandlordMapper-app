import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { createDatabasePool } from './database.js';
import { createPropertyRepository } from './propertyRepository.js';

const config = loadConfig();
const pool = createDatabasePool(config.database);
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
    await pool.end();
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
