import assert from 'node:assert/strict';
import test from 'node:test';
import { createPropertyRepository } from '../src/propertyRepository.js';

test('searches across fields with multi-token matching, word similarity, pagination, and LIKE escaping', async () => {
  const calls = [];
  const db = {
    query: async (...args) => {
      calls.push(args);
      return {
        rows: [
          { situs_address: '100 Congress Ave', search_match: 'Address' },
          { situs_address: '200 Congress Ave', search_match: 'Owner name' },
          { situs_address: '300 Congress Ave', search_match: 'Address + Owner name' },
        ],
      };
    },
  };
  const repository = createPropertyRepository(db);

  const result = await repository.search("2200 Congress%_' OR true --", {
    limit: 2,
    offset: 4,
  });

  assert.equal(result.items.length, 2);
  assert.deepEqual(result.pagination, { limit: 2, offset: 4, hasMore: true });
  assert.equal(result.items[0].address, '100 Congress Ave');
  assert.equal(result.items[0].searchMatch, 'Address');
  assert.match(calls[0][0], /situs_address ILIKE \$5/);
  assert.match(calls[0][0], /<% situs_address/);
  assert.match(calls[0][0], /total_token_score DESC/);
  assert.match(calls[0][0], /matched_field_count DESC/);
  assert.match(calls[0][0], /LIMIT \$14 OFFSET \$15/);
  assert.equal(calls[0][1][0], "%2200 Congress\\%\\_' OR true --%");
  assert.equal(calls[0][1][1], "2200 Congress%_' OR true --");
  assert.equal(calls[0][1][2], "2200 Congress\\%\\_' OR true --%");
  assert.equal(calls[0][1][3], '2200');
  assert.equal(calls[0][1][4], '%2200%');
  assert.equal(calls[0][1].at(-2), 3);
  assert.equal(calls[0][1].at(-1), 4);
});

test('looks up related properties sharing a landlord group_assign ID', async () => {
  const calls = [];
  const db = {
    query: async (...args) => {
      calls.push(args);
      return {
        rows: [
          { situs_address: '100 Congress Ave', situs_pid: '101', group_assign: 'GROUP-1' },
          { situs_address: '200 Congress Ave', situs_pid: '102', group_assign: 'GROUP-1' },
        ],
      };
    },
  };
  const repository = createPropertyRepository(db);

  const result = await repository.findByGroup('GROUP-1', { limit: 10, offset: 0 });

  assert.equal(result.items.length, 2);
  assert.deepEqual(result.pagination, { limit: 10, offset: 0, hasMore: false });
  assert.match(calls[0][0], /WHERE group_assign = \$1/);
  assert.deepEqual(calls[0][1], ['GROUP-1', 11, 0]);
});

test('restricts search SQL to group_assign when field is groupId', async () => {
  const calls = [];
  const db = {
    query: async (...args) => {
      calls.push(args);
      return { rows: [{ situs_address: '100 Congress Ave', group_assign: '1', search_match: 'Exact group ID' }] };
    },
  };
  const repository = createPropertyRepository(db);
  const result = await repository.search('1', { field: 'groupId' });

  assert.equal(result.items.length, 1);
  assert.match(calls[0][0], /group_assign ILIKE \$5/);
  assert.doesNotMatch(calls[0][0], /situs_address ILIKE \$5/);
});
