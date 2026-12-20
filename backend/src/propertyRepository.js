import { mapProperty } from './propertyMapper.js';

const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 50;
const MAX_TOKENS = 6;

const PROPERTY_COLUMNS = `
  situs_year,
  situs_address,
  situs_pid,
  totalsqftlivingarea,
  property_units,
  year_built,
  state_code,
  is_owner_out_of_state,
  is_financialized,
  is_mom_and_pop,
  owner_name,
  agent_name,
  recent_purchase_date,
  county,
  owner_name_scraped,
  owner_active_year,
  corp_business_name,
  corp_ttn,
  corp_sos_registration_status,
  corp_tx_sos_file_num,
  corp_registered_agent_name,
  group_assign,
  hhi_rank,
  rpl_themes
`;

function escapeLike(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

function tokenizeQuery(query) {
  const seen = new Set();
  const tokens = [];

  for (const part of query.trim().split(/\s+/)) {
    const normalized = part.trim();
    if (!normalized) continue;
    const key = normalized.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tokens.push(normalized);
    if (tokens.length >= MAX_TOKENS) break;
  }

  return tokens;
}

function clampLimit(value) {
  const numeric = Number.parseInt(value, 10);
  if (!Number.isFinite(numeric) || numeric < 1) return DEFAULT_LIMIT;
  return Math.min(numeric, MAX_LIMIT);
}

function clampOffset(value) {
  const numeric = Number.parseInt(value, 10);
  if (!Number.isFinite(numeric) || numeric < 0) return 0;
  return numeric;
}

const FIELD_SCOPES = {
  all: ['propertyId', 'groupId', 'address', 'entity', 'owner'],
  address: ['address'],
  propertyId: ['propertyId'],
  groupId: ['groupId'],
  owner: ['entity', 'owner'],
};

const SEARCH_COLUMN_MAP = {
  propertyId: [{ column: 'situs_pid', fuzzy: true }],
  groupId: [{ column: 'group_assign', fuzzy: false }],
  address: [{ column: 'situs_address', fuzzy: true }],
  entity: [{ column: 'corp_business_name', fuzzy: true }],
  owner: [
    { column: 'owner_name', fuzzy: true },
    { column: 'owner_name_scraped', fuzzy: true },
  ],
};

function getAllowedFieldKeys(field) {
  return FIELD_SCOPES[field] || FIELD_SCOPES.all;
}

function buildTokenMatchPredicate(tokenIndex, rawParam, likeParam, includeFuzzy, fieldKeys) {
  const specs = fieldKeys.flatMap((key) => SEARCH_COLUMN_MAP[key] || []);
  const clauses = specs.map(({ column }) => `${column} ILIKE ${likeParam} ESCAPE '\\'`);

  if (includeFuzzy) {
    clauses.push(
      ...specs.filter((spec) => spec.fuzzy).map(({ column }) => `${rawParam} <% ${column}`),
    );
  }

  return `/* token ${tokenIndex} */ (${clauses.join(' OR ')})`;
}

function buildColumnTokenScore(columnExpr, rawParam, likeParam, includeFuzzy) {
  const fuzzyBranch = includeFuzzy
    ? `ELSE word_similarity(LOWER(${rawParam}), LOWER(COALESCE(${columnExpr}, '')))`
    : 'ELSE 0';

  return `CASE WHEN ${columnExpr} ILIKE ${likeParam} ESCAPE '\\' THEN 1.0 ${fuzzyBranch} END`;
}

export function createPropertyRepository(db) {
  return {
    async search(query, { field = 'all', limit = DEFAULT_LIMIT, offset = 0 } = {}) {
      const normalizedQuery = query.trim();
      const safeLimit = clampLimit(limit);
      const safeOffset = clampOffset(offset);
      const tokens = tokenizeQuery(normalizedQuery);
      const fieldKeys = getAllowedFieldKeys(field);
      const activeSet = new Set(fieldKeys);

      const params = [
        `%${escapeLike(normalizedQuery)}%`,
        normalizedQuery,
        `${escapeLike(normalizedQuery)}%`,
      ];

      const tokenPredicates = [];
      const pidTokenScores = [];
      const groupTokenScores = [];
      const addressTokenScores = [];
      const entityTokenScores = [];
      const ownerTokenScores = [];
      const bestTokenScores = [];

      tokens.forEach((token, index) => {
        const rawParam = `$${params.length + 1}`;
        const likeParam = `$${params.length + 2}`;
        params.push(token, `%${escapeLike(token)}%`);

        const includeFuzzy = token.length >= 3;
        tokenPredicates.push(
          buildTokenMatchPredicate(index, rawParam, likeParam, includeFuzzy, fieldKeys),
        );

        const activeScoreExprs = [];
        const pidExpr = activeSet.has('propertyId')
          ? buildColumnTokenScore('situs_pid', rawParam, likeParam, includeFuzzy)
          : '0';
        const groupExpr = activeSet.has('groupId')
          ? buildColumnTokenScore('group_assign', rawParam, likeParam, false)
          : '0';
        const addressExpr = activeSet.has('address')
          ? buildColumnTokenScore('situs_address', rawParam, likeParam, includeFuzzy)
          : '0';
        const entityExpr = activeSet.has('entity')
          ? buildColumnTokenScore('corp_business_name', rawParam, likeParam, includeFuzzy)
          : '0';
        const combinedOwnerExpr = activeSet.has('owner')
          ? `GREATEST(${buildColumnTokenScore('owner_name_scraped', rawParam, likeParam, includeFuzzy)}, ${buildColumnTokenScore('owner_name', rawParam, likeParam, includeFuzzy)})`
          : '0';

        if (activeSet.has('propertyId')) {
          pidTokenScores.push(pidExpr);
          activeScoreExprs.push(pidExpr);
        }
        if (activeSet.has('groupId')) {
          groupTokenScores.push(groupExpr);
          activeScoreExprs.push(groupExpr);
        }
        if (activeSet.has('address')) {
          addressTokenScores.push(addressExpr);
          activeScoreExprs.push(addressExpr);
        }
        if (activeSet.has('entity')) {
          entityTokenScores.push(entityExpr);
          activeScoreExprs.push(entityExpr);
        }
        if (activeSet.has('owner')) {
          ownerTokenScores.push(combinedOwnerExpr);
          activeScoreExprs.push(combinedOwnerExpr);
        }

        bestTokenScores.push(`GREATEST(${activeScoreExprs.join(', ')})`);
      });

      const limitParam = `$${params.length + 1}`;
      const offsetParam = `$${params.length + 2}`;
      params.push(safeLimit + 1, safeOffset);

      const pidScoreExpr = pidTokenScores.length ? pidTokenScores.join(' + ') : '0';
      const groupScoreExpr = groupTokenScores.length ? groupTokenScores.join(' + ') : '0';
      const addressScoreExpr = addressTokenScores.length ? addressTokenScores.join(' + ') : '0';
      const entityScoreExpr = entityTokenScores.length ? entityTokenScores.join(' + ') : '0';
      const ownerScoreExpr = ownerTokenScores.length ? ownerTokenScores.join(' + ') : '0';
      const totalTokenScoreExpr = bestTokenScores.length ? bestTokenScores.join(' + ') : '0';

      const whereClause = tokenPredicates.length
        ? tokenPredicates.join(' AND ')
        : 'FALSE';

      const result = await db.query(
        `WITH candidates AS (
           SELECT
               ${PROPERTY_COLUMNS},
               ${activeSet.has('propertyId') ? "word_similarity(LOWER($2), LOWER(COALESCE(situs_pid, '')))" : '0'} AS pid_similarity,
               ${activeSet.has('groupId') ? "word_similarity(LOWER($2), LOWER(COALESCE(group_assign, '')))" : '0'} AS group_similarity,
               ${activeSet.has('address') ? "word_similarity(LOWER($2), LOWER(COALESCE(situs_address, '')))" : '0'} AS address_similarity,
               ${activeSet.has('entity') ? "word_similarity(LOWER($2), LOWER(COALESCE(corp_business_name, '')))" : '0'} AS entity_similarity,
               ${activeSet.has('owner') ? "GREATEST(word_similarity(LOWER($2), LOWER(COALESCE(owner_name_scraped, ''))), word_similarity(LOWER($2), LOWER(COALESCE(owner_name, ''))))" : '0'} AS owner_similarity,
               (${pidScoreExpr}) AS pid_token_score,
               (${groupScoreExpr}) AS group_token_score,
               (${addressScoreExpr}) AS address_token_score,
               (${entityScoreExpr}) AS entity_token_score,
               (${ownerScoreExpr}) AS owner_token_score,
               (${totalTokenScoreExpr}) AS total_token_score
           FROM properties
           WHERE ${whereClause}
         ),
         ranked AS (
           SELECT
               *,
               CASE
                 WHEN ${activeSet.has('propertyId') ? "LOWER(COALESCE(situs_pid, '')) = LOWER($2)" : 'FALSE'} THEN 1000
                 WHEN ${activeSet.has('groupId') ? "LOWER(COALESCE(group_assign, '')) = LOWER($2)" : 'FALSE'} THEN 950
                 WHEN ${activeSet.has('address') ? "LOWER(COALESCE(situs_address, '')) = LOWER($2)" : 'FALSE'} THEN 900
                 WHEN ${activeSet.has('entity') ? "LOWER(COALESCE(corp_business_name, '')) = LOWER($2)" : 'FALSE'} THEN 850
                 WHEN ${activeSet.has('owner') ? "(LOWER(COALESCE(owner_name_scraped, '')) = LOWER($2) OR LOWER(COALESCE(owner_name, '')) = LOWER($2))" : 'FALSE'} THEN 840
                 WHEN ${activeSet.has('propertyId') ? "situs_pid ILIKE $3 ESCAPE '\\'" : 'FALSE'} THEN 800
                 WHEN ${activeSet.has('groupId') ? "group_assign ILIKE $3 ESCAPE '\\'" : 'FALSE'} THEN 780
                 WHEN ${activeSet.has('address') ? "situs_address ILIKE $3 ESCAPE '\\'" : 'FALSE'} THEN 750
                 WHEN ${activeSet.has('owner') ? "(owner_name_scraped ILIKE $3 ESCAPE '\\' OR owner_name ILIKE $3 ESCAPE '\\')" : 'FALSE'} THEN 710
                 WHEN ${activeSet.has('entity') ? "corp_business_name ILIKE $3 ESCAPE '\\'" : 'FALSE'} THEN 700
                 WHEN ${activeSet.has('propertyId') ? "situs_pid ILIKE $1 ESCAPE '\\'" : 'FALSE'} THEN 650
                 WHEN ${activeSet.has('groupId') ? "group_assign ILIKE $1 ESCAPE '\\'" : 'FALSE'} THEN 630
                 WHEN ${activeSet.has('address') ? "situs_address ILIKE $1 ESCAPE '\\'" : 'FALSE'} THEN 600
                 WHEN ${activeSet.has('owner') ? "(owner_name_scraped ILIKE $1 ESCAPE '\\' OR owner_name ILIKE $1 ESCAPE '\\')" : 'FALSE'} THEN 560
                 WHEN ${activeSet.has('entity') ? "corp_business_name ILIKE $1 ESCAPE '\\'" : 'FALSE'} THEN 550
                 ELSE 0
               END AS search_rank,
               (
                 CASE WHEN pid_token_score >= 0.6 THEN 1 ELSE 0 END +
                 CASE WHEN group_token_score >= 0.6 THEN 1 ELSE 0 END +
                 CASE WHEN address_token_score >= 0.6 THEN 1 ELSE 0 END +
                 CASE WHEN entity_token_score >= 0.6 THEN 1 ELSE 0 END +
                 CASE WHEN owner_token_score >= 0.6 THEN 1 ELSE 0 END
               ) AS matched_field_count,
               GREATEST(
                 pid_similarity, group_similarity, address_similarity, entity_similarity, owner_similarity
               ) AS similarity_rank,
               CASE
                 WHEN ${activeSet.has('propertyId') ? "LOWER(COALESCE(situs_pid, '')) = LOWER($2)" : 'FALSE'} THEN 'Exact property ID'
                 WHEN ${activeSet.has('groupId') ? "LOWER(COALESCE(group_assign, '')) = LOWER($2)" : 'FALSE'} THEN 'Exact group ID'
                 WHEN ${activeSet.has('address') ? "LOWER(COALESCE(situs_address, '')) = LOWER($2)" : 'FALSE'} THEN 'Exact address'
                 WHEN ${activeSet.has('entity') ? "LOWER(COALESCE(corp_business_name, '')) = LOWER($2)" : 'FALSE'} THEN 'Exact legal entity'
                 WHEN ${activeSet.has('owner') ? "(LOWER(COALESCE(owner_name_scraped, '')) = LOWER($2) OR LOWER(COALESCE(owner_name, '')) = LOWER($2))" : 'FALSE'} THEN 'Exact owner name'
                 WHEN ${activeSet.has('propertyId') ? "situs_pid ILIKE $3 ESCAPE '\\'" : 'FALSE'} THEN 'Property ID'
                 WHEN ${activeSet.has('groupId') ? "group_assign ILIKE $3 ESCAPE '\\'" : 'FALSE'} THEN 'Group ID'
                 WHEN ${activeSet.has('address') ? "situs_address ILIKE $3 ESCAPE '\\'" : 'FALSE'} THEN 'Address'
                 WHEN ${activeSet.has('owner') ? "(owner_name_scraped ILIKE $3 ESCAPE '\\' OR owner_name ILIKE $3 ESCAPE '\\')" : 'FALSE'} THEN 'Owner name'
                 WHEN ${activeSet.has('entity') ? "corp_business_name ILIKE $3 ESCAPE '\\'" : 'FALSE'} THEN 'Legal entity'
                 WHEN (
                   CASE WHEN pid_token_score >= 0.6 THEN 1 ELSE 0 END +
                   CASE WHEN group_token_score >= 0.6 THEN 1 ELSE 0 END +
                   CASE WHEN address_token_score >= 0.6 THEN 1 ELSE 0 END +
                   CASE WHEN entity_token_score >= 0.6 THEN 1 ELSE 0 END +
                   CASE WHEN owner_token_score >= 0.6 THEN 1 ELSE 0 END
                 ) >= 2 THEN CONCAT_WS(
                   ' + ',
                   CASE WHEN pid_token_score >= 0.6 THEN 'Property ID' END,
                   CASE WHEN group_token_score >= 0.6 THEN 'Group ID' END,
                   CASE WHEN address_token_score >= 0.6 THEN 'Address' END,
                   CASE WHEN owner_token_score >= 0.6 THEN 'Owner name' END,
                   CASE WHEN entity_token_score >= 0.6 THEN 'Legal entity' END
                 )
                 WHEN pid_token_score >= GREATEST(group_token_score, address_token_score, entity_token_score, owner_token_score)
                   THEN CASE WHEN situs_pid ILIKE $1 ESCAPE '\\' THEN 'Property ID' ELSE 'Similar property ID' END
                 WHEN group_token_score >= GREATEST(pid_token_score, address_token_score, entity_token_score, owner_token_score)
                   THEN CASE WHEN group_assign ILIKE $1 ESCAPE '\\' THEN 'Group ID' ELSE 'Similar group ID' END
                 WHEN address_token_score >= GREATEST(pid_token_score, group_token_score, entity_token_score, owner_token_score)
                   THEN CASE WHEN situs_address ILIKE $1 ESCAPE '\\' THEN 'Address' ELSE 'Similar address' END
                 WHEN entity_token_score >= GREATEST(pid_token_score, group_token_score, address_token_score, owner_token_score)
                   THEN CASE WHEN corp_business_name ILIKE $1 ESCAPE '\\' THEN 'Legal entity' ELSE 'Similar legal entity' END
                 ELSE CASE
                   WHEN owner_name_scraped ILIKE $1 ESCAPE '\\' OR owner_name ILIKE $1 ESCAPE '\\'
                     THEN 'Owner name'
                   ELSE 'Similar owner name'
                 END
               END AS search_match
           FROM candidates
         )
         SELECT
           ${PROPERTY_COLUMNS},
           search_match
         FROM ranked
         ORDER BY
           search_rank DESC,
           total_token_score DESC,
           matched_field_count DESC,
           similarity_rank DESC,
           situs_address,
           situs_pid
         LIMIT ${limitParam} OFFSET ${offsetParam}`,
        params,
      );

      const hasMore = result.rows.length > safeLimit;
      const items = result.rows.slice(0, safeLimit).map(mapProperty);

      return {
        items,
        pagination: {
          limit: safeLimit,
          offset: safeOffset,
          hasMore,
        },
      };
    },

    async findByGroup(groupId, { limit = DEFAULT_LIMIT, offset = 0 } = {}) {
      const normalizedGroupId = String(groupId || '').trim();
      const safeLimit = clampLimit(limit);
      const safeOffset = clampOffset(offset);

      if (!normalizedGroupId) {
        return {
          items: [],
          pagination: { limit: safeLimit, offset: safeOffset, hasMore: false },
        };
      }

      const result = await db.query(
        `SELECT ${PROPERTY_COLUMNS}
         FROM properties
         WHERE group_assign = $1
         ORDER BY situs_address, situs_pid
         LIMIT $2 OFFSET $3`,
        [normalizedGroupId, safeLimit + 1, safeOffset],
      );

      const hasMore = result.rows.length > safeLimit;
      const items = result.rows.slice(0, safeLimit).map(mapProperty);

      return {
        items,
        pagination: {
          limit: safeLimit,
          offset: safeOffset,
          hasMore,
        },
      };
    },
  };
}
