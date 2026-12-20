import assert from 'node:assert/strict';
import test from 'node:test';
import { findDevFixturesByGroup, searchDevFixtures } from './devFixtures.js';

test('searches fixture addresses, property IDs, owners, and entities together with cross-field, typo, and pagination support', () => {
  const oakwoodMatches = searchDevFixtures('2200');
  const ownerMatches = searchDevFixtures('Marigold');
  const entityMatches = searchDevFixtures('Manor Road Homes LLC');
  const propertyIdMatches = searchDevFixtures('AUS-1003');
  const crossFieldMatches = searchDevFixtures('2200 Marigold');
  const nonContiguousAddress = searchDevFixtures('1705 Congress');
  const typoMatches = searchDevFixtures('Congres');
  const paged = searchDevFixtures('2200', { limit: 2, offset: 0 });

  assert.deepEqual(
    oakwoodMatches.items.map((result) => result.address),
    ['2200 Oakwood Court', '2200 Oakwood Lane', '2200 Oakwood Terrace'],
  );
  assert.equal(ownerMatches.items[0].searchMatch, 'Owner name');
  assert.equal(entityMatches.items[0].searchMatch, 'Exact legal entity');
  assert.equal(propertyIdMatches.items[0].searchMatch, 'Exact property ID');
  assert.equal(crossFieldMatches.items[0].address, '2200 Oakwood Lane');
  assert.match(crossFieldMatches.items[0].searchMatch, /Address/);
  assert.match(crossFieldMatches.items[0].searchMatch, /Owner name/);
  assert.equal(nonContiguousAddress.items[0].address, '1705 South Congress Avenue');
  assert.equal(typoMatches.items[0].address, '1705 South Congress Avenue');
  assert.equal(paged.items.length, 2);
  assert.equal(paged.pagination.hasMore, true);
});

test('finds related fixture properties sharing a landlord group ID', () => {
  const groupMatches = findDevFixturesByGroup('GROUP-200');
  assert.deepEqual(
    groupMatches.items.map((record) => record.address),
    ['2200 Oakwood Lane', '2200 Oakwood Terrace', '640 East Riverside Drive'],
  );
});

test('supports Group ID search and scoped search fields', () => {
  const directGroup = searchDevFixtures('GROUP-200');
  const numericGroup = searchDevFixtures('200', { field: 'groupId' });
  const addressOnly = searchDevFixtures('Marigold', { field: 'address' });
  const ownerOnly = searchDevFixtures('Marigold', { field: 'owner' });

  assert.equal(directGroup.items[0].searchMatch, 'Exact group ID');
  assert.equal(numericGroup.items.length, 3);
  assert.equal(addressOnly.items.length, 0);
  assert.equal(ownerOnly.items.length, 1);
});
