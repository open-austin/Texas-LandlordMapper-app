import assert from 'node:assert/strict';
import test from 'node:test';
import { mapProperty } from '../src/propertyMapper.js';

test('maps a CSV-derived row to the stable frontend model', () => {
  const result = mapProperty({
    situs_address: '100 Congress Ave',
    situs_pid: '42',
    owner_name: 'Example Owner LLC',
    property_units: '10',
    year_built: '1980',
    hhi_rank: '0.996',
    rpl_themes: '0.75',
  });

  assert.equal(result.address, '100 Congress Ave');
  assert.equal(result.ownership.owner, 'Example Owner LLC');
  assert.equal(result.conditions.units, '10');
  assert.equal(result.conditions.yearBuilt, '1980');
  assert.equal(result.socioEconomic.hhiRank, '99.6%');
  assert.equal(result.socioEconomic.rplThemes, '75.0%');
});

test('prefers a scraped owner and formats numeric R dates', () => {
  const result = mapProperty({
    situs_address: '200 Main St',
    owner_name: 'Fallback Owner',
    owner_name_scraped: 'Recorded Owner',
    recent_purchase_date: '15471',
  });

  assert.equal(result.ownership.owner, 'Recorded Owner');
  assert.equal(result.ownership.recentPurchase, '2012-05-11');
});

test('treats CSV NA values as unavailable', () => {
  const result = mapProperty({
    situs_address: '300 Main St',
    situs_pid: 'NA',
    group_assign: '7',
    year_built: 'NA',
    hhi_rank: 'NA',
  });
  assert.equal(result.conditions.yearBuilt, 'N/A');
  assert.equal(result.ownership.ownerNum, '7');
  assert.equal(result.ownership.financials, 'Data Unavailable');
  assert.equal(result.socioEconomic.hhiRank, 'N/A');
});
