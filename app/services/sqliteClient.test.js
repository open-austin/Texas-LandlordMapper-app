import assert from 'node:assert/strict';
import test from 'node:test';
import { gzipSync } from 'node:zlib';
import initSqlJs from 'sql.js';
import { createSqliteRepository, decompressGzipIfNeeded } from './sqliteClient.js';

async function createTestRepository() {
  const SQL = await initSqlJs();
  const db = new SQL.Database();
  db.run(`
    CREATE TABLE properties (
      situs_year TEXT, situs_address TEXT, situs_pid TEXT, situs_zip TEXT,
      totalsqftlivingarea TEXT, property_units TEXT, year_built TEXT, state_code TEXT,
      is_owner_out_of_state TEXT, is_financialized TEXT, is_mom_and_pop TEXT,
      owner_name TEXT, agent_name TEXT, recent_purchase_date TEXT, county TEXT,
      owner_name_scraped TEXT, owner_active_year TEXT, corp_business_name TEXT,
      corp_ttn TEXT, corp_sos_registration_status TEXT, corp_tx_sos_file_num TEXT,
      corp_registered_agent_name TEXT, group_assign TEXT, hhi_rank TEXT, rpl_themes TEXT
    );
    INSERT INTO properties VALUES
      ('2025','2200 OAKWOOD LN','AUS-1002','78704','4800','6','1984','B2','FALSE','FALSE','TRUE','MARIGOLD LLC','N/A','2020-01-15','Travis','Marigold Residential','2025','Marigold Residential Properties LLC','320001','Active','801','Agent A','GROUP-200','0.42','0.55'),
      ('2025','2200 OAKWOOD TER','AUS-1008','78704','6200','8','1991','B2','FALSE','FALSE','TRUE','OAKWOOD LLC','N/A','NA','Travis','Oakwood Holdings','2025','Oakwood Terrace Holdings LLC','320002','Active','802','Agent A','GROUP-200','0.45','0.50'),
      ('2025','1705 S CONGRESS AVE','AUS-1004','78704','9400','14','1978','B2','TRUE','TRUE','FALSE','CONGRESS VENTURES','N/A','NA','Travis','Congress Street Community Ventures','2025','Congress Street Community Ventures LLC','320003','Active','803','Agent B','1','0.61','0.72'),
      ('2025','106 PR 6731 NATALIA','MED-9001','78059','1800','2','2001','A1','FALSE','FALSE','TRUE','MEDINA OWNER','N/A','NA','Medina','Medina Owner','2025','','','','','','2200','0.20','0.30');
    CREATE INDEX idx_properties_group ON properties(group_assign);
    CREATE VIRTUAL TABLE properties_fts USING fts4(
      content="properties",
      situs_pid, group_assign, situs_address, owner_name, owner_name_scraped, corp_business_name,
      tokenize=unicode61
    );
    INSERT INTO properties_fts(properties_fts) VALUES ('rebuild');
  `);
  return createSqliteRepository(db);
}

test('queries compressed sqlite snapshot with FTS4, field scopes, Group ID search, and portfolio lookup', async () => {
  const repo = await createTestRepository();

  const oakwood = await repo.search('2200');
  assert.deepEqual(
    oakwood.items.slice(0, 2).map((item) => item.propertyId),
    ['AUS-1002', 'AUS-1008'],
  );
  assert.equal(oakwood.items[0].searchMatch, 'Address');

  const explicitNumericGroup = await repo.search('2200', { field: 'groupId' });
  assert.equal(explicitNumericGroup.items[0].propertyId, 'MED-9001');
  assert.equal(explicitNumericGroup.items[0].searchMatch, 'Exact group ID');

  const singleCharGroup = await repo.search('1', { field: 'groupId' });
  assert.equal(singleCharGroup.items.length, 1);
  assert.equal(singleCharGroup.items[0].groupId, '1');
  assert.equal(singleCharGroup.items[0].searchMatch, 'Exact group ID');

  const ownerScopeMiss = await repo.search('Oakwood', { field: 'owner' });
  assert.equal(ownerScopeMiss.items[0].propertyId, 'AUS-1008');

  const crossField = await repo.search('2200 Marigold');
  assert.equal(crossField.items[0].propertyId, 'AUS-1002');
  assert.match(crossField.items[0].searchMatch, /Address/);

  const portfolio = await repo.findByGroup('GROUP-200');
  assert.equal(portfolio.items.length, 2);
});

test('decompresses gzip payloads transparently and passes raw SQLite bytes through unchanged', async () => {
  const raw = new TextEncoder().encode('SQLite format 3\0test');
  const gz = gzipSync(raw);
  assert.deepEqual(await decompressGzipIfNeeded(gz), raw);
  assert.deepEqual(await decompressGzipIfNeeded(raw), raw);
});
