import { getJson } from '../lib/api';

export async function searchPropertyData(query, options = {}) {
  const normalizedQuery = query?.trim();
  if (!normalizedQuery) return null;

  const search = new URLSearchParams({ q: normalizedQuery });
  const response = await getJson(`/v1/properties/search?${search}`, options);
  return response.data;
}
