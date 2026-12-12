function getApiBaseUrl() {
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/$/, '');
  if (!apiBaseUrl) {
    throw new Error('Missing VITE_API_BASE_URL. Add it to .env.local.');
  }
  return apiBaseUrl;
}

export async function getJson(path, { signal } = {}) {
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(
      body.error || `API request failed with status ${response.status}.`,
    );
  }

  return response.json();
}
