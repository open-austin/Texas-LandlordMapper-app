export const SEARCH_FIELD_OPTIONS = [
  {
    value: 'all',
    label: 'All fields',
    minLength: 3,
    placeholder: 'Search address, property ID, group ID, owner, or legal entity...',
  },
  {
    value: 'address',
    label: 'Address',
    minLength: 3,
    placeholder: 'Search by street address (e.g. 2200 Oakwood)...',
  },
  {
    value: 'propertyId',
    label: 'Property ID',
    minLength: 3,
    placeholder: 'Search by appraisal property ID (e.g. AUS-1003)...',
  },
  {
    value: 'groupId',
    label: 'Group ID',
    minLength: 1,
    placeholder: 'Search by landlord group ID (e.g. 200 or GROUP-200)...',
  },
  {
    value: 'owner',
    label: 'Owner / Entity',
    minLength: 3,
    placeholder: 'Search by owner name or legal entity...',
  },
];

const FIELD_CONFIG_BY_VALUE = Object.fromEntries(
  SEARCH_FIELD_OPTIONS.map((option) => [option.value, option]),
);

export function normalizeSearchField(value) {
  return typeof value === 'string' && FIELD_CONFIG_BY_VALUE[value] ? value : 'all';
}

export function getSearchFieldConfig(value) {
  return FIELD_CONFIG_BY_VALUE[normalizeSearchField(value)];
}

export function buildResultsUrl(query, field = 'all') {
  const params = new URLSearchParams({ q: String(query || '').trim() });
  const normalizedField = normalizeSearchField(field);
  if (normalizedField !== 'all') {
    params.set('field', normalizedField);
  }
  return `/results?${params.toString()}`;
}
