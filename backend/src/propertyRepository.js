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

function buildTokenMatchPredicate(tokenIndex, rawParam, likeParam, includeFuzzy) {
  const clauses = [
    `situs_address ILIKE ${likeParam} ESCAPE '\\'`,
    `situs_pid ILIKE ${likeParam} ESCAPE '\\'`,
    `owner_name ILIKE ${likeParam} ESCAPE '\\'`,
    `owner_name_scraped ILIKE ${likeParam} ESCAPE '\\'`,
    `corp_business_name ILIKE ${likeParam} ESCAPE '\\'`,
  ];

  if (includeFuzzy) {
    clauses.push(
      `${rawParam} <% situs_address`,
      `${rawParam} <% situs_pid`,
      `${rawParam} <% owner_name`,
      `${rawParam} <% owner_name_scraped`,
      `${rawParam} <% corp_business_name`,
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
    async search(query, { limit = DEFAULT_LIMIT, offset = 0 } = {}) {
      const normalizedQuery = query.trim();
      const safeLimit = clampLimit(limit);
      const safeOffset = clampOffset(offset);
      const tokens = tokenizeQuery(normalizedQuery);

      const params = [
        `%${escapeLike(normalizedQuery)}%`,
        normalizedQuery,
        `${escapeLike(normalizedQuery)}%`,
      ];

      const tokenPredicates = [];
      const pidTokenScores = [];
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
          buildTokenMatchPredicate(index, rawParam, likeParam, includeFuzzy),
        );

        const pidExpr = buildColumnTokenScore('situs_pid', rawParam, likeParam, includeFuzzy);
        const addressExpr = buildColumnTokenScore('situs_address', rawParam, likeParam, includeFuzzy);
        const entityExpr = buildColumnTokenScore('corp_business_name', rawParam, likeParam, includeFuzzy);
        const scrapedOwnerExpr = buildColumnTokenScore('owner_name_scraped', rawParam, likeParam, includeFuzzy);
        const ownerExpr = buildColumnTokenScore('owner_name', rawParam, likeParam, includeFuzzy);
        const combinedOwnerExpr = `GREATEST(${scrapedOwnerExpr}, ${ownerExpr})`;

        pidTokenScores.push(pidExpr);
        addressTokenScores.push(addressExpr);
        entityTokenScores.push(entityExpr);
        ownerTokenScores.push(combinedOwnerExpr);
        bestTokenScores.push(
          `GREATEST(${pidExpr}, ${addressExpr}, ${entityExpr}, ${combinedOwnerExpr})`,
        );
      });

      const limitParam = `$${params.length + 1}`;
      const offsetParam = `$${params.length + 2}`;
      params.push(safeLimit + 1, safeOffset);

      const pidScoreExpr = pidTokenScores.length ? pidTokenScores.join(' + ') : '0';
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
               word_similarity(LOWER($2), LOWER(COALESCE(situs_pid, ''))) AS pid_similarity,
               word_similarity(LOWER($2), LOWER(COALESCE(situs_address, ''))) AS address_similarity,
               word_similarity(LOWER($2), LOWER(COALESCE(corp_business_name, ''))) AS entity_similarity,
               GREATEST(
                 word_similarity(LOWER($2), LOWER(COALESCE(owner_name_scraped, ''))),
                 word_similarity(LOWER($2), LOWER(COALESCE(owner_name, '')))
               ) AS owner_similarity,
               (${pidScoreExpr}) AS pid_token_score,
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
                 WHEN LOWER(COALESCE(situs_pid, '')) = LOWER($2) THEN 1000
                 WHEN LOWER(COALESCE(situs_address, '')) = LOWER($2) THEN 900
                 WHEN LOWER(COALESCE(corp_business_name, '')) = LOWER($2) THEN 850
                 WHEN LOWER(COALESCE(owner_name_scraped, '')) = LOWER($2)
                   OR LOWER(COALESCE(owner_name, '')) = LOWER($2) THEN 840
                 WHEN situs_pid ILIKE $3 ESCAPE '\\' THEN 800
                 WHEN situs_address ILIKE $3 ESCAPE '\\' THEN 750
                 WHEN owner_name_scraped ILIKE $3 ESCAPE '\\'
                   OR owner_name ILIKE $3 ESCAPE '\\' THEN 710
                 WHEN corp_business_name ILIKE $3 ESCAPE '\\' THEN 700
                 WHEN situs_pid ILIKE $1 ESCAPE '\\' THEN 650
                 WHEN situs_address ILIKE $1 ESCAPE '\\' THEN 600
                 WHEN owner_name_scraped ILIKE $1 ESCAPE '\\'
                   OR owner_name ILIKE $1 ESCAPE '\\' THEN 560
                 WHEN corp_business_name ILIKE $1 ESCAPE '\\' THEN 550
                 ELSE 0
               END AS search_rank,
               (
                 CASE WHEN pid_token_score >= 0.6 THEN 1 ELSE 0 END +
                 CASE WHEN address_token_score >= 0.6 THEN 1 ELSE 0 END +
                 CASE WHEN entity_token_score >= 0.6 THEN 1 ELSE 0 END +
                 CASE WHEN owner_token_score >= 0.6 THEN 1 ELSE 0 END
               ) AS matched_field_count,
               GREATEST(
                 pid_similarity, address_similarity, entity_similarity, owner_similarity
               ) AS similarity_rank,
               CASE
                 WHEN LOWER(COALESCE(situs_pid, '')) = LOWER($2) THEN 'Exact property ID'
                 WHEN LOWER(COALESCE(situs_address, '')) = LOWER($2) THEN 'Exact address'
                 WHEN LOWER(COALESCE(corp_business_name, '')) = LOWER($2) THEN 'Exact legal entity'
                 WHEN LOWER(COALESCE(owner_name_scraped, '')) = LOWER($2)
                   OR LOWER(COALESCE(owner_name, '')) = LOWER($2) THEN 'Exact owner name'
                 WHEN situs_pid ILIKE $3 ESCAPE '\\' THEN 'Property ID'
                 WHEN situs_address ILIKE $3 ESCAPE '\\' THEN 'Address'
                 WHEN owner_name_scraped ILIKE $3 ESCAPE '\\'
                   OR owner_name ILIKE $3 ESCAPE '\\' THEN 'Owner name'
                 WHEN corp_business_name ILIKE $3 ESCAPE '\\' THEN 'Legal entity'
                 WHEN (
                   CASE WHEN pid_token_score >= 0.6 THEN 1 ELSE 0 END +
                   CASE WHEN address_token_score >= 0.6 THEN 1 ELSE 0 END +
                   CASE WHEN entity_token_score >= 0.6 THEN 1 ELSE 0 END +
                   CASE WHEN owner_token_score >= 0.6 THEN 1 ELSE 0 END
                 ) >= 2 THEN CONCAT_WS(
                   ' + ',
                   CASE WHEN pid_token_score >= 0.6 THEN 'Property ID' END,
                   CASE WHEN address_token_score >= 0.6 THEN 'Address' END,
                   CASE WHEN owner_token_score >= 0.6 THEN 'Owner name' END,
                   CASE WHEN entity_token_score >= 0.6 THEN 'Legal entity' END
                 )
                 WHEN pid_token_score >= GREATEST(address_token_score, entity_token_score, owner_token_score)
                   THEN CASE WHEN situs_pid ILIKE $1 ESCAPE '\\' THEN 'Property ID' ELSE 'Similar property ID' END
                 WHEN address_token_score >= GREATEST(pid_token_score, entity_token_score, owner_token_score)
                   THEN CASE WHEN situs_address ILIKE $1 ESCAPE '\\' THEN 'Address' ELSE 'Similar address' END
                 WHEN entity_token_score >= GREATEST(pid_token_score, address_token_score, owner_token_score)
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
