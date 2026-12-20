import initSqlJs from 'sql.js';
import { mapProperty } from './propertyMapper.js';

const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 50;
const MAX_TOKENS = 6;

const PROPERTY_SELECT_COLUMNS = `
  p.situs_year,
  p.situs_address,
  p.situs_pid,
  p.situs_zip,
  p.totalsqftlivingarea,
  p.property_units,
  p.year_built,
  p.state_code,
  p.is_owner_out_of_state,
  p.is_financialized,
  p.is_mom_and_pop,
  p.owner_name,
  p.agent_name,
  p.recent_purchase_date,
  p.county,
  p.owner_name_scraped,
  p.owner_active_year,
  p.corp_business_name,
  p.corp_ttn,
  p.corp_sos_registration_status,
  p.corp_tx_sos_file_num,
  p.corp_registered_agent_name,
  p.group_assign,
  p.hhi_rank,
  p.rpl_themes
`;

const FIELD_SCOPES = {
  all: ['propertyId', 'groupId', 'address', 'entity', 'owner'],
  address: ['address'],
  propertyId: ['propertyId'],
  groupId: ['groupId'],
  owner: ['entity', 'owner'],
};

const RANKED_FIELDS = [
  {
    key: 'propertyId',
    label: 'Property ID',
    exactLabel: 'Exact property ID',
    exactRank: 1000,
    prefixRank: 800,
    subRank: 650,
    ftsColumns: ['situs_pid'],
    get: (row) => [row.situs_pid],
  },
  {
    key: 'address',
    label: 'Address',
    exactLabel: 'Exact address',
    exactRank: 900,
    prefixRank: 750,
    subRank: 600,
    ftsColumns: ['situs_address'],
    get: (row) => [row.situs_address],
  },
  {
    key: 'entity',
    label: 'Legal entity',
    exactLabel: 'Exact legal entity',
    exactRank: 850,
    prefixRank: 700,
    subRank: 550,
    ftsColumns: ['corp_business_name'],
    get: (row) => [row.corp_business_name],
  },
  {
    key: 'owner',
    label: 'Owner name',
    exactLabel: 'Exact owner name',
    exactRank: 840,
    prefixRank: 710,
    subRank: 560,
    ftsColumns: ['owner_name_scraped', 'owner_name'],
    get: (row) => [row.owner_name_scraped, row.owner_name],
  },
  {
    key: 'groupId',
    label: 'Group ID',
    exactLabel: 'Exact group ID',
    exactRank: 540,
    prefixRank: 520,
    subRank: 500,
    ftsColumns: ['group_assign'],
    get: (row) => [row.group_assign],
  },
];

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

function tokenizeFtsTerms(query) {
  const matches = String(query || '')
    .trim()
    .match(/[\p{L}\p{N}]+/gu);
  if (!matches) return [];
  const seen = new Set();
  const tokens = [];
  for (const raw of matches) {
    const lower = raw.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    tokens.push(lower);
    if (tokens.length >= MAX_TOKENS) break;
  }
  return tokens;
}

function tokenizeRawQuery(query) {
  const seen = new Set();
  const tokens = [];
  for (const part of String(query || '').trim().split(/\s+/)) {
    const lower = part.toLowerCase();
    if (!lower || seen.has(lower)) continue;
    seen.add(lower);
    tokens.push(lower);
    if (tokens.length >= MAX_TOKENS) break;
  }
  return tokens;
}

function execRows(db, sql, params = []) {
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    const rows = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject());
    }
    return rows;
  } finally {
    stmt.free();
  }
}

function scoreMatchedRow(row, normalizedQuery, rawTokens, activeFields) {
  let searchRank = 0;
  let exactOrPrefixLabel = null;
  const matchedLabels = [];

  for (const field of activeFields) {
    const values = field
      .get(row)
      .filter((v) => v !== null && v !== undefined && String(v).trim() !== '' && String(v).toUpperCase() !== 'NA')
      .map((v) => String(v).trim().toLowerCase());

    let fieldRank = 0;
    let fieldLabel = null;
    for (const value of values) {
      if (value === normalizedQuery) {
        if (field.exactRank > fieldRank) {
          fieldRank = field.exactRank;
          fieldLabel = field.exactLabel;
        }
      } else if (value.startsWith(normalizedQuery)) {
        if (field.prefixRank > fieldRank) {
          fieldRank = field.prefixRank;
          fieldLabel = field.label;
        }
      } else if (value.includes(normalizedQuery)) {
        if (field.subRank > fieldRank) {
          fieldRank = field.subRank;
        }
      }
    }

    if (fieldRank > searchRank) {
      searchRank = fieldRank;
      exactOrPrefixLabel = fieldLabel;
    }

    const tokenHits = rawTokens.filter((token) =>
      values.some((value) => value.includes(token)),
    ).length;

    if (tokenHits > 0) {
      matchedLabels.push({ label: field.label, tokenHits });
    }
  }

  let searchMatch = exactOrPrefixLabel;
  if (!searchMatch) {
    if (matchedLabels.length >= 2) {
      searchMatch = matchedLabels.map((entry) => entry.label).join(' + ');
    } else if (matchedLabels.length === 1) {
      searchMatch = matchedLabels[0].label;
    } else {
      searchMatch = activeFields[0]?.label || 'Match';
    }
  }

  const totalTokenHits = matchedLabels.reduce((sum, entry) => sum + entry.tokenHits, 0);

  return {
    ...row,
    search_match: searchMatch,
    _searchRank: searchRank,
    _totalTokenHits: totalTokenHits,
    _matchedFieldCount: matchedLabels.length,
  };
}

function buildFtsMatchExpression(tokens, allowedFields) {
  const ftsColumns = allowedFields.flatMap((field) => field.ftsColumns);
  return tokens
    .map((token) => {
      const perColumn = ftsColumns.map((col) => `${col}:${token}*`);
      return perColumn.length === 1 ? perColumn[0] : `(${perColumn.join(' OR ')})`;
    })
    .join(' AND ');
}

function buildLikeFallbackQuery(tokens, allowedFields, candidateLimit) {
  const columns = allowedFields.flatMap((field) => field.ftsColumns);
  const params = [];
  const tokenClauses = tokens.map((token) => {
    const escaped = `%${token.replace(/[\\%_]/g, '\\$&')}%`;
    const colChecks = columns.map((col) => {
      params.push(escaped);
      return `LOWER(COALESCE(p.${col}, '')) LIKE ? ESCAPE '\\'`;
    });
    return `(${colChecks.join(' OR ')})`;
  });
  params.push(candidateLimit);

  return {
    sql: `SELECT ${PROPERTY_SELECT_COLUMNS}
          FROM properties p
          WHERE ${tokenClauses.join(' AND ')}
          LIMIT ?`,
    params,
  };
}

export function createSqliteRepository(db) {
  return {
    async search(query, { field = 'all', limit = DEFAULT_LIMIT, offset = 0 } = {}) {
      const normalizedQuery = String(query || '').trim().toLowerCase();
      const safeLimit = clampLimit(limit);
      const safeOffset = clampOffset(offset);
      if (!normalizedQuery) {
        return { items: [], pagination: { limit: safeLimit, offset: safeOffset, hasMore: false } };
      }

      const scopeKeys = FIELD_SCOPES[field] || FIELD_SCOPES.all;
      const activeFields = RANKED_FIELDS.filter((entry) => scopeKeys.includes(entry.key));
      const rawTokens = tokenizeRawQuery(normalizedQuery);
      const ftsTokens = tokenizeFtsTerms(normalizedQuery);
      const candidateFetchCap = Math.max(200, (safeOffset + safeLimit + 1) * 4);

      let rows = [];
      if (field === 'groupId' && rawTokens.length === 1) {
        const rawGroup = String(query || '').trim();
        rows = execRows(
          db,
          `SELECT ${PROPERTY_SELECT_COLUMNS}
           FROM properties p
           WHERE p.group_assign = ?
           ORDER BY p.situs_address, p.situs_pid
           LIMIT ?`,
          [rawGroup, candidateFetchCap],
        );
        if (rows.length === 0) {
          const upperGroup = rawGroup.toUpperCase();
          if (upperGroup !== rawGroup) {
            rows = execRows(
              db,
              `SELECT ${PROPERTY_SELECT_COLUMNS}
               FROM properties p
               WHERE p.group_assign = ?
               ORDER BY p.situs_address, p.situs_pid
               LIMIT ?`,
              [upperGroup, candidateFetchCap],
            );
          }
        }
        if (rows.length === 0) {
          const token = rawTokens[0];
          const likePattern = `%${token.replace(/[\\%_]/g, '\\$&')}%`;
          rows = execRows(
            db,
            `SELECT ${PROPERTY_SELECT_COLUMNS}
             FROM properties p
             WHERE LOWER(COALESCE(p.group_assign, '')) LIKE ? ESCAPE '\\'
             ORDER BY p.situs_address, p.situs_pid
             LIMIT ?`,
            [likePattern, candidateFetchCap],
          );
        }
      } else if (ftsTokens.length > 0) {
        const matchExpr = buildFtsMatchExpression(ftsTokens, activeFields);
        rows = execRows(
          db,
          `SELECT ${PROPERTY_SELECT_COLUMNS}
           FROM properties p
           JOIN properties_fts f ON p.rowid = f.docid
           WHERE properties_fts MATCH ?
           LIMIT ?`,
          [matchExpr, candidateFetchCap],
        );
      }

      if (rows.length === 0 && rawTokens.length > 0) {
        const fallback = buildLikeFallbackQuery(rawTokens, activeFields, candidateFetchCap);
        rows = execRows(db, fallback.sql, fallback.params);
      }

      const ranked = rows
        .map((row) => scoreMatchedRow(row, normalizedQuery, rawTokens, activeFields))
        .sort((left, right) => {
          if (left._searchRank !== right._searchRank) return right._searchRank - left._searchRank;
          if (left._totalTokenHits !== right._totalTokenHits) return right._totalTokenHits - left._totalTokenHits;
          if (left._matchedFieldCount !== right._matchedFieldCount) return right._matchedFieldCount - left._matchedFieldCount;
          return String(left.situs_address || '').localeCompare(String(right.situs_address || ''));
        });

      const paged = ranked.slice(safeOffset, safeOffset + safeLimit + 1);
      const hasMore = paged.length > safeLimit;

      return {
        items: paged.slice(0, safeLimit).map((row) => mapProperty(row)),
        pagination: { limit: safeLimit, offset: safeOffset, hasMore },
      };
    },

    async findByGroup(groupId, { limit = DEFAULT_LIMIT, offset = 0 } = {}) {
      const normalizedGroupId = String(groupId || '').trim();
      const safeLimit = clampLimit(limit);
      const safeOffset = clampOffset(offset);
      if (!normalizedGroupId) {
        return { items: [], pagination: { limit: safeLimit, offset: safeOffset, hasMore: false } };
      }

      const rows = execRows(
        db,
        `SELECT ${PROPERTY_SELECT_COLUMNS}
         FROM properties p
         WHERE p.group_assign = ?
         ORDER BY p.situs_address, p.situs_pid
         LIMIT ? OFFSET ?`,
        [normalizedGroupId, safeLimit + 1, safeOffset],
      );

      const hasMore = rows.length > safeLimit;
      return {
        items: rows.slice(0, safeLimit).map((row) => mapProperty(row)),
        pagination: { limit: safeLimit, offset: safeOffset, hasMore },
      };
    },
  };
}

export async function decompressGzipIfNeeded(rawBytes) {
  const bytes = rawBytes instanceof Uint8Array ? rawBytes : new Uint8Array(rawBytes);
  const isGzip = bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
  if (!isGzip) return bytes;

  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

let cachedRepositoryPromise = null;

function resolveSnapshotUrl() {
  const configured = import.meta.env.VITE_SQLITE_URL?.trim();
  if (configured) return configured;
  const baseUrl = import.meta.env.BASE_URL || '/';
  return `${baseUrl}data/properties-compact.sqlite.gz`;
}

export async function getSqliteRepository() {
  if (cachedRepositoryPromise) return cachedRepositoryPromise;

  cachedRepositoryPromise = (async () => {
    const baseUrl = import.meta.env.BASE_URL || '/';
    const [SQL, response] = await Promise.all([
      initSqlJs({ locateFile: (file) => `${baseUrl}${file}` }),
      fetch(resolveSnapshotUrl()),
    ]);

    if (!response.ok) {
      throw new Error(`Snapshot download failed with HTTP ${response.status}.`);
    }

    const compressedOrRaw = new Uint8Array(await response.arrayBuffer());
    const dbBytes = await decompressGzipIfNeeded(compressedOrRaw);
    const db = new SQL.Database(dbBytes);
    return createSqliteRepository(db);
  })().catch((error) => {
    cachedRepositoryPromise = null;
    throw error;
  });

  return cachedRepositoryPromise;
}
