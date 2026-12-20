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

test('returns multiple ranked property results with pagination metadata', async () => {
  const properties = [
    { address: '100 Congress Ave' },
    { address: '200 Congress Ave' },
  ];
  const calls = [];
  const repository = {
    search: async (query, options) => {
      calls.push({ query, options });
      return {
        items: properties,
        pagination: { limit: 10, offset: 20, hasMore: true },
      };
    },
  };
  await withServer(repository, async (baseUrl) => {
    const response = await fetch(
      `${baseUrl}/v1/properties/search?q=Congress&limit=10&offset=20`,
    );
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      data: properties,
      pagination: { limit: 10, offset: 20, hasMore: true },
    });
  assert.deepEqual(
    calls[0],
    {
      query: 'Congress',
      options: { limit: '10', offset: '20' },
    },
  );
  });
});

test('allows single-character queries when searching by groupId', async () => {
  const calls = [];
  const repository = {
    search: async (query, options) => {
      calls.push({ query, options });
      return { items: [], pagination: { limit: 25, offset: 0, hasMore: false } };
    },
  };
  await withServer(repository, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/v1/properties/search?q=1&field=groupId`);
    assert.equal(response.status, 200);
    assert.deepEqual(calls[0], {
      query: '1',
      options: { field: 'groupId', limit: undefined, offset: undefined },
    });
  });
});

test('returns an empty result list when no property matches', async () => {
  const repository = {
    search: async () => ({
      items: [],
      pagination: { limit: 25, offset: 0, hasMore: false },
    }),
  };
  await withServer(repository, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/v1/properties/search?q=Missing`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      data: [],
      pagination: { limit: 25, offset: 0, hasMore: false },
    });
  });
});

test('returns properties belonging to a landlord group', async () => {
  const properties = [{ address: '100 Congress Ave', groupId: 'GROUP-1' }];
  const repository = {
    findByGroup: async () => ({
      items: properties,
      pagination: { limit: 25, offset: 0, hasMore: false },
    }),
  };
  await withServer(repository, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/v1/properties/group/GROUP-1`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      data: properties,
      pagination: { limit: 25, offset: 0, hasMore: false },
    });
  });
});
