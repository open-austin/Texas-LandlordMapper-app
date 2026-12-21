import { getJson } from '../lib/api';
import { findDevFixturesByGroup, searchDevFixtures } from './devFixtures';
import { getSqliteRepository } from './sqliteClient';

function toPaginatedResult(response, limit, offset) {
  const items = Array.isArray(response?.data) ? response.data : [];
  const pagination = response?.pagination || {
    limit,
    offset,
    hasMore: false,
  };

  return { items, pagination };
}

export function getDataMode() {
  const configured = import.meta.env.VITE_LANDLORD_MAPPER_DATA_MODE?.trim();
  if (configured) return configured;
  if (import.meta.env.VITE_API_BASE_URL?.trim()) return 'live';
  return 'sqlite';
}

export async function searchProperties(
  query,
  { signal, limit = 25, offset = 0 } = {},
) {
  const normalizedQuery = query?.trim();
  if (!normalizedQuery) return null;

  const mode = getDataMode();

  if (mode === 'fake') {
    return searchDevFixtures(normalizedQuery, { limit, offset });
  }

  if (mode === 'sqlite') {
    const sqliteRepo = await getSqliteRepository();
    return sqliteRepo.search(normalizedQuery, { limit, offset });
  }

  const search = new URLSearchParams({
    q: normalizedQuery,
    limit: String(limit),
    offset: String(offset),
  });
  const response = await getJson(`/v1/properties/search?${search}`, { signal });
  return toPaginatedResult(response, limit, offset);
}

export async function getPropertiesByGroup(
  groupId,
  { signal, limit = 25, offset = 0 } = {},
) {
  const normalizedGroupId = groupId?.trim();
  if (!normalizedGroupId) {
    return { items: [], pagination: { limit, offset, hasMore: false } };
  }

  const mode = getDataMode();

  if (mode === 'fake') {
    return findDevFixturesByGroup(normalizedGroupId, { limit, offset });
  }

  if (mode === 'sqlite') {
    const sqliteRepo = await getSqliteRepository();
    return sqliteRepo.findByGroup(normalizedGroupId, { limit, offset });
  }

  const search = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  const response = await getJson(
    `/v1/properties/group/${encodeURIComponent(normalizedGroupId)}?${search}`,
    { signal },
  );
  return toPaginatedResult(response, limit, offset);
}

export async function searchPropertyData(query, options = {}) {
  const result = await searchProperties(query, options);
  return result?.items?.[0] || null;
}
