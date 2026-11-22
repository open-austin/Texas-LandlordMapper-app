import assert from 'node:assert/strict';
import test from 'node:test';
import { createPropertyRepository } from '../src/propertyRepository.js';

test('uses parameters and escapes LIKE wildcards', async () => {
  const calls = [];
  const db = {
    query: async (...args) => {
      calls.push(args);
      return { rows: [{ situs_address: '100 Congress Ave' }] };
    },
  };
  const repository = createPropertyRepository(db);

  await repository.search("Congress%_' OR true --");

  assert.match(calls[0][0], /ILIKE \$1/);
  assert.equal(calls[0][1][0], "%Congress\\%\\_' OR true --%");
  assert.equal(calls[0][1][1], "Congress%_' OR true --");
});
