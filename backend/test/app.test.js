import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../src/app.js';

async function withServer(repository, run) {
  const server = createApp({
    repository,
    allowedOrigins: ['http://localhost:5173'],
  }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));

  try {
    const { port } = server.address();
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

test('returns readiness from GET /health', async () => {
  await withServer({}, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/health`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: 'ok' });
  });
});

test('requires a search query between 3 and 200 characters', async () => {
  await withServer({}, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/v1/properties/search?q=%20`);
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), {
      error: 'Query must be between 3 and 200 characters.',
    });
  });
});

test('returns the property result', async () => {
  const property = { address: '100 Congress Ave' };
  const repository = { search: async () => property };
  await withServer(repository, async (baseUrl) => {
    const response = await fetch(
      `${baseUrl}/v1/properties/search?q=Congress`,
    );
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { data: property });
  });
});

test('returns null when no property matches', async () => {
  const repository = { search: async () => null };
  await withServer(repository, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/v1/properties/search?q=Missing`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { data: null });
  });
});
