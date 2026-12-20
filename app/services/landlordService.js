import { getJson } from '../lib/api';
import { findDevFixturesByGroup, searchDevFixtures } from './devFixtures';
import { normalizeSearchField } from './searchFields';

function toPaginatedResult(response, limit, offset) {
  const items = Array.isArray(response?.data) ? response.data : [];
  const pagination = response?.pagination || {
    limit,
    offset,
    hasMore: false,
  };

  return { items, pagination };
}

export async function searchProperties(
  query,
  { field = 'all', signal, limit = 25, offset = 0 } = {},
) {
  const normalizedQuery = query?.trim();
  if (!normalizedQuery) return null;

  const normalizedField = normalizeSearchField(field);

  if (import.meta.env.VITE_LANDLORD_MAPPER_DATA_MODE === 'fake') {
    return searchDevFixtures(normalizedQuery, {
      field: normalizedField,
      limit,
      offset,
    });
  }

  const search = new URLSearchParams({
    q: normalizedQuery,
    limit: String(limit),
    offset: String(offset),
  });
  if (normalizedField !== 'all') {
    search.set('field', normalizedField);
  }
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

  if (import.meta.env.VITE_LANDLORD_MAPPER_DATA_MODE === 'fake') {
    return findDevFixturesByGroup(normalizedGroupId, { limit, offset });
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
