import { getJson } from '../lib/api';
import { searchDevFixtures } from './devFixtures';

export async function searchProperties(query, options = {}) {
  const normalizedQuery = query?.trim();
  if (!normalizedQuery) return null;

  if (import.meta.env.VITE_LANDLORD_MAPPER_DATA_MODE === 'fake') {
    return searchDevFixtures(normalizedQuery, options.mode);
  }

  const search = new URLSearchParams({ q: normalizedQuery });
  const response = await getJson(`/v1/properties/search?${search}`, options);
  return response.data ? [response.data] : [];
}

export async function searchPropertyData(query, options = {}) {
  const results = await searchProperties(query, options);
  return results?.[0] || null;
}
