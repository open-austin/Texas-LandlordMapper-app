import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  ExternalLink,
  FileCheck2,
  FileText,
  Home,
  Loader2,
  Map,
  Shield,
  Users,
} from 'lucide-react';
import InfoPopover from '../components/InfoPopover';
import InfoRow from '../components/InfoRow';
import SearchBar from '../components/home/SearchBar';
import {
  getDataMode,
  getPropertiesByGroup,
  searchProperties,
} from '../services/landlordService';

const TOC_SECTIONS = [
  { id: 'overview', label: 'Property Overview' },
  { id: 'provenance', label: 'Data Provenance' },
  { id: 'ownership', label: 'Ownership & Legal' },
  { id: 'landlord-group', label: 'Landlord Group' },
  { id: 'conditions', label: 'Property Conditions' },
  { id: 'neighborhood', label: 'Neighborhood Context' },
  { id: 'unintegrated', label: 'Unintegrated Feeds' },
  { id: 'organizing', label: 'Organizing Potential' },
];

function formatFlag(value, trueLabel, falseLabel) {
  if (!value) return null;
  return value.toLowerCase() === 'true' ? trueLabel : falseLabel;
}

function parseNumericField(value) {
  if (!value || value === 'N/A') return null;
  const numeric = Number.parseInt(String(value).replace(/[^0-9]/g, ''), 10);
  return Number.isFinite(numeric) ? numeric : null;
}

function matchesYearFilter(year, yearFilter) {
  if (yearFilter === 'all') return true;
  if (year === null) return false;
  if (yearFilter === 'pre-1970') return year < 1970;
  if (yearFilter === '1970-1989') return year >= 1970 && year <= 1989;
  if (yearFilter === '1990-2009') return year >= 1990 && year <= 2009;
  if (yearFilter === '2010-plus') return year >= 2010;
  return true;
}

function matchesFieldFilter(searchMatch, matchFilter) {
  if (matchFilter === 'all') return true;
  const label = String(searchMatch || '');
  if (matchFilter === 'address') return /address/i.test(label);
  if (matchFilter === 'property-id') return /property id/i.test(label);
  if (matchFilter === 'owner-entity') return /owner|legal entity/i.test(label);
  if (matchFilter === 'group-id') return /group id/i.test(label);
  return true;
}

function filterAndSortResults(
  items,
  { yearFilter, minUnitsFilter, groupOnly, matchFilter, sortBy },
) {
  const minUnits =
    minUnitsFilter === 'any' ? 0 : Number.parseInt(minUnitsFilter, 10) || 0;

  const filtered = items.filter((item) => {
    const year = parseNumericField(item.conditions?.yearBuilt);
    const units = parseNumericField(item.conditions?.units);
    const groupId = item.groupId || item.ownership?.groupId;

    if (!matchesYearFilter(year, yearFilter)) return false;
    if (minUnits > 0 && (units === null || units < minUnits)) return false;
    if (groupOnly && !groupId) return false;
    if (!matchesFieldFilter(item.searchMatch, matchFilter)) return false;
    return true;
  });

  if (sortBy === 'relevance') return filtered;

  return [...filtered].sort((left, right) => {
    if (sortBy === 'year-asc' || sortBy === 'year-desc') {
      const leftYear = parseNumericField(left.conditions?.yearBuilt);
      const rightYear = parseNumericField(right.conditions?.yearBuilt);
      if (leftYear === null && rightYear === null) return 0;
      if (leftYear === null) return 1;
      if (rightYear === null) return -1;
      return sortBy === 'year-asc' ? leftYear - rightYear : rightYear - leftYear;
    }

    if (sortBy === 'units-desc') {
      const leftUnits = parseNumericField(left.conditions?.units);
      const rightUnits = parseNumericField(right.conditions?.units);
      if (leftUnits === null && rightUnits === null) return 0;
      if (leftUnits === null) return 1;
      if (rightUnits === null) return -1;
      return rightUnits - leftUnits;
    }

    return 0;
  });
}

export default function LocationResult() {
  const [searchParams] = useSearchParams();
  const query = searchParams.get('q');
  const navigate = useNavigate();

  const [results, setResults] = useState([]);
  const [pagination, setPagination] = useState({ limit: 25, offset: 0, hasMore: false });
  const [groupSearchResults, setGroupSearchResults] = useState([]);
  const [groupSearchPagination, setGroupSearchPagination] = useState({
    limit: 25,
    offset: 0,
    hasMore: false,
  });
  const [expandedSection, setExpandedSection] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(null);
  const [inspectedProperty, setInspectedProperty] = useState(null);
  const [groupProperties, setGroupProperties] = useState([]);
  const [groupLoading, setGroupLoading] = useState(false);
  const [groupError, setGroupError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeSection, setActiveSection] = useState('overview');
  const [yearFilter, setYearFilter] = useState('all');
  const [minUnitsFilter, setMinUnitsFilter] = useState('any');
  const [groupOnly, setGroupOnly] = useState(false);
  const [matchFilter, setMatchFilter] = useState('all');
  const [sortBy, setSortBy] = useState('relevance');

  const dataMode = getDataMode();
  const isFakeMode = dataMode === 'fake';

  useEffect(() => {
    setYearFilter('all');
    setMinUnitsFilter('any');
    setGroupOnly(false);
    setMatchFilter('all');
    setExpandedSection(null);
    setSortBy('relevance');
  }, [query]);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchData() {
      const normalizedQuery = query?.trim();

      if (!normalizedQuery || (normalizedQuery.length < 3 && !/^\d+$/.test(normalizedQuery))) {
        setLoading(false);
        setResults([]);
        setGroupSearchResults([]);
        setInspectedProperty(null);
        setPagination({ limit: 25, offset: 0, hasMore: false });
        setGroupSearchPagination({ limit: 25, offset: 0, hasMore: false });
        setError('invalid-query');
        return;
      }

      setLoading(true);
      setError(null);
      setInspectedProperty(null);

      try {
        const singleToken = !/\s/.test(normalizedQuery);
        const textPromise =
          normalizedQuery.length >= 3
            ? searchProperties(normalizedQuery, {
                signal: controller.signal,
                limit: 25,
                offset: 0,
              })
            : Promise.resolve({ items: [], pagination: { limit: 25, offset: 0, hasMore: false } });
        const groupPromise = singleToken
          ? getPropertiesByGroup(normalizedQuery, {
              signal: controller.signal,
              limit: 25,
              offset: 0,
            }).catch((groupErr) => {
              if (groupErr?.name === 'AbortError') throw groupErr;
              return { items: [], pagination: { limit: 25, offset: 0, hasMore: false } };
            })
          : Promise.resolve({ items: [], pagination: { limit: 25, offset: 0, hasMore: false } });

        const [searchResponse, groupResponse] = await Promise.all([
          textPromise,
          groupPromise,
        ]);

        const matchedResults = searchResponse?.items || [];
        const matchedGroupResults = (groupResponse?.items || []).map((item) => ({
          ...item,
          searchMatch: item.searchMatch || 'Exact Landlord Group ID',
        }));

        setResults(matchedResults);
        setPagination(
          searchResponse?.pagination || { limit: 25, offset: 0, hasMore: false },
        );
        setGroupSearchResults(matchedGroupResults);
        setGroupSearchPagination(
          groupResponse?.pagination || { limit: 25, offset: 0, hasMore: false },
        );

        const totalMatched = matchedResults.length + matchedGroupResults.length;
        if (matchedResults.length === 1 && matchedGroupResults.length === 0) {
          setSelectedIndex(0);
        } else if (matchedResults.length === 0 && matchedGroupResults.length === 1) {
          setSelectedIndex(null);
          setInspectedProperty(matchedGroupResults[0]);
        } else {
          setSelectedIndex(null);
        }
        setError(totalMatched ? null : 'not-found');
      } catch (requestError) {
        if (requestError.name === 'AbortError') return;
        console.error('Property search failed:', requestError);
        setResults([]);
        setGroupSearchResults([]);
        setPagination({ limit: 25, offset: 0, hasMore: false });
        setGroupSearchPagination({ limit: 25, offset: 0, hasMore: false });
        setError('unavailable');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    fetchData();

    return () => controller.abort();
  }, [query]);

  const activeProperty =
    inspectedProperty || (selectedIndex !== null ? results[selectedIndex] : null);
  const activeGroupId =
    activeProperty?.groupId || activeProperty?.ownership?.groupId || null;

  useEffect(() => {
    if (!activeGroupId) {
      setGroupProperties([]);
      setGroupLoading(false);
      setGroupError(false);
      return undefined;
    }

    const controller = new AbortController();
    setGroupLoading(true);
    setGroupError(false);

    async function fetchGroup() {
      try {
        const response = await getPropertiesByGroup(activeGroupId, {
          signal: controller.signal,
          limit: 25,
          offset: 0,
        });
        setGroupProperties(response?.items || []);
      } catch (requestError) {
        if (requestError.name === 'AbortError') return;
        console.error('Group lookup failed:', requestError);
        setGroupProperties([]);
        setGroupError(true);
      } finally {
        if (!controller.signal.aborted) setGroupLoading(false);
      }
    }

    fetchGroup();

    return () => controller.abort();
  }, [activeGroupId]);

  useEffect(() => {
    if (!activeProperty || typeof IntersectionObserver === 'undefined') return undefined;

    const elements = TOC_SECTIONS.map(({ id }) => document.getElementById(id)).filter(
      Boolean,
    );
    if (!elements.length) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target?.id) {
          setActiveSection(visible[0].target.id);
        }
      },
      { rootMargin: '-100px 0px -60% 0px', threshold: 0.05 },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [activeProperty]);

  const handleLoadMore = async () => {
    if (!query?.trim() || loadingMore || !pagination.hasMore) return;
    setLoadingMore(true);

    try {
      const nextOffset = pagination.offset + pagination.limit;
      const searchResponse = await searchProperties(query, {
        limit: pagination.limit,
        offset: nextOffset,
      });
      const nextItems = searchResponse?.items || [];
      setResults((previous) => [...previous, ...nextItems]);
      setPagination(
        searchResponse?.pagination || {
          limit: pagination.limit,
          offset: nextOffset,
          hasMore: false,
        },
      );
    } catch (requestError) {
      console.error('Loading additional property results failed:', requestError);
    } finally {
      setLoadingMore(false);
    }
  };

  const handleLoadMoreGroup = async () => {
    const normalizedQuery = query?.trim();
    if (!normalizedQuery || loadingMore || !groupSearchPagination.hasMore) return;
    setLoadingMore(true);

    try {
      const nextOffset = groupSearchPagination.offset + groupSearchPagination.limit;
      const groupResponse = await getPropertiesByGroup(normalizedQuery, {
        limit: groupSearchPagination.limit,
        offset: nextOffset,
      });
      const nextItems = (groupResponse?.items || []).map((item) => ({
        ...item,
        searchMatch: item.searchMatch || 'Exact Landlord Group ID',
      }));
      setGroupSearchResults((previous) => [...previous, ...nextItems]);
      setGroupSearchPagination(
        groupResponse?.pagination || {
          limit: groupSearchPagination.limit,
          offset: nextOffset,
          hasMore: false,
        },
      );
    } catch (requestError) {
      console.error('Loading additional group matches failed:', requestError);
    } finally {
      setLoadingMore(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center text-gray-500 p-4">
        <Loader2 className="w-10 h-10 animate-spin text-blue-600 mb-4" />
        <p>Searching records for "{query}"...</p>
      </div>
    );
  }

  if (error || (!results.length && !groupSearchResults.length)) {
    const errorContent = {
      'invalid-query': {
        title: 'Enter at least 3 characters (or a numeric Group ID)',
        message:
          'Search using a street address, property ID, group ID, owner name, or legal entity.',
      },
      unavailable: {
        title:
          dataMode === 'sqlite'
            ? 'Could not load property data'
            : 'Property data is not available yet',
        message:
          dataMode === 'sqlite'
            ? 'The static property snapshot could not be loaded. Refresh the page or try again shortly.'
            : 'The backend database is offline. Please try again after it has been started.',
      },
      'not-found': {
        title: 'No results found',
        message: `We couldn't find any properties matching "${query}".`,
      },
    }[error] || {
      title: 'No results found',
      message: `We couldn't find any properties matching "${query}".`,
    };

    return (
      <div className="w-full max-w-4xl mx-auto p-6 sm:p-8 text-center">
        <div className="mb-6">
          <SearchBar initialValue={query || ''} compact />
        </div>
        <div className="bg-white p-8 sm:p-12 rounded-2xl shadow-sm border border-gray-200">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            {errorContent.title}
          </h2>
          <p className="text-gray-500 mb-6">{errorContent.message}</p>
          <button
            onClick={() => navigate('/')}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  if (!activeProperty) {
    const normalizedQuery = query?.trim() || '';
    const hasBothCategories = results.length > 0 && groupSearchResults.length > 0;
    const filterOpts = {
      yearFilter,
      minUnitsFilter,
      groupOnly,
      matchFilter,
      sortBy,
    };
    const visibleTextResults = filterAndSortResults(results, filterOpts);
    const visibleGroupResults = filterAndSortResults(groupSearchResults, filterOpts);
    const hasActiveFilters =
      yearFilter !== 'all' ||
      minUnitsFilter !== 'any' ||
      groupOnly ||
      matchFilter !== 'all' ||
      sortBy !== 'relevance';

    const showSplitOverview =
      hasBothCategories && matchFilter === 'all' && !expandedSection;
    const showGroupOnlyList =
      matchFilter === 'group-id' || (results.length === 0 && groupSearchResults.length > 0);
    const activeList = showGroupOnlyList ? visibleGroupResults : visibleTextResults;
    const activePagination = showGroupOnlyList ? groupSearchPagination : pagination;
    const onActiveLoadMore = showGroupOnlyList ? handleLoadMoreGroup : handleLoadMore;

    const totalLoaded = results.length + groupSearchResults.length;
    const totalVisible = visibleTextResults.length + visibleGroupResults.length;
    const anyHasMore = pagination.hasMore || groupSearchPagination.hasMore;

    const resetAllFilters = () => {
      setYearFilter('all');
      setMinUnitsFilter('any');
      setGroupOnly(false);
      setMatchFilter('all');
      setExpandedSection(null);
      setSortBy('relevance');
    };

    const renderResultCard = (result, keyPrefix) => (
      <button
        key={`${keyPrefix}-${result.propertyId || result.address}`}
        type="button"
        onClick={() => {
          setSelectedIndex(null);
          setInspectedProperty(result);
        }}
        className="w-full rounded-xl border border-gray-200 bg-white p-4 text-left shadow-sm transition hover:border-blue-400 hover:bg-blue-50"
      >
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div>
            <div className="font-semibold text-gray-900">{result.address}</div>
            <div className="mt-1 text-sm text-gray-600">
              Property ID: <span className="font-medium">{result.propertyId}</span> ·
              Owner: <span className="font-medium">{result.ownership.owner}</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              {result.searchMatch && (
                <span className="rounded bg-blue-50 px-2 py-0.5 font-medium text-blue-700 border border-blue-200">
                  Best match: {result.searchMatch}
                </span>
              )}
              {result.conditions.yearBuilt !== 'N/A' && (
                <span className="rounded bg-gray-100 px-2 py-0.5 text-gray-700">
                  Built {result.conditions.yearBuilt}
                </span>
              )}
              {result.conditions.units !== 'N/A' && (
                <span className="rounded bg-gray-100 px-2 py-0.5 text-gray-700">
                  {result.conditions.units} est. units
                </span>
              )}
              {(result.groupId || result.ownership.groupId) && (
                <span className="rounded bg-purple-50 px-2 py-0.5 text-purple-700 border border-purple-200">
                  Group {result.groupId || result.ownership.groupId}
                </span>
              )}
            </div>
          </div>
          <span className="whitespace-nowrap text-sm font-semibold text-blue-700">
            View property
          </span>
        </div>
      </button>
    );

    const isOverviewNav = matchFilter === 'all' && !expandedSection;
    const isPropertiesNav =
      expandedSection === 'properties' ||
      ['address', 'property-id', 'owner-entity'].includes(matchFilter);
    const isGroupNav = matchFilter === 'group-id';

    return (
      <div className="w-full max-w-6xl mx-auto p-4 sm:p-6 lg:p-8">
        <div className="mb-4">
          <button
            onClick={() => navigate('/')}
            className="flex items-center text-sm text-gray-500 hover:text-blue-600 transition font-medium"
          >
            <ArrowLeft className="w-4 h-4 mr-1.5" /> Home
          </button>
        </div>

        <div className="mb-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
            Search results
          </p>
          <h1 className="mt-1 text-2xl font-bold text-gray-900">
            {hasActiveFilters
              ? `${totalVisible} of ${totalLoaded} loaded matches`
              : `${totalLoaded} potential matches${anyHasMore ? '+' : ''}`}
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            {showSplitOverview
              ? `Matches for "${normalizedQuery}" across property records and Landlord Group ID.`
              : `Choose the property that matches your query, "${normalizedQuery}".`}
          </p>
        </div>

        <div className="mb-6">
          <SearchBar initialValue={query || ''} compact />
        </div>

        {isFakeMode && (
          <div className="mb-6 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Synthetic development data. These are not real property records.
          </div>
        )}

        <div className="lg:grid lg:grid-cols-[270px_1fr] lg:items-start lg:gap-6 space-y-6 lg:space-y-0">
          {/* Left sidebar: result categories + post-search filters */}
          <aside className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm lg:sticky lg:top-6">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">
                Result Types
              </h2>
              <nav className="space-y-1 text-sm">
                <button
                  type="button"
                  onClick={() => {
                    setMatchFilter('all');
                    setExpandedSection(null);
                  }}
                  className={`w-full flex items-center justify-between rounded-lg px-3 py-2 text-left transition ${
                    isOverviewNav
                      ? 'bg-blue-50 text-blue-700 font-semibold'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <FileText className="w-4 h-4" />
                    <span>All matches</span>
                  </span>
                  <span className="text-xs text-gray-500">
                    {totalLoaded}
                    {anyHasMore ? '+' : ''}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (isGroupNav) setMatchFilter('all');
                    setExpandedSection('properties');
                  }}
                  className={`w-full flex items-center justify-between rounded-lg px-3 py-2 text-left transition ${
                    isPropertiesNav
                      ? 'bg-blue-50 text-blue-700 font-semibold'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Building2 className="w-4 h-4" />
                    <span>Properties</span>
                  </span>
                  <span className="text-xs text-gray-500">
                    {results.length}
                    {pagination.hasMore ? '+' : ''}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setExpandedSection(null);
                    setMatchFilter('group-id');
                  }}
                  className={`w-full flex items-center justify-between rounded-lg px-3 py-2 text-left transition ${
                    isGroupNav
                      ? 'bg-blue-50 text-blue-700 font-semibold'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Users className="w-4 h-4" />
                    <span>Landlord Group ID</span>
                  </span>
                  <span className="text-xs text-gray-500">
                    {groupSearchResults.length}
                    {groupSearchPagination.hasMore ? '+' : ''}
                  </span>
                </button>
              </nav>
            </div>

            <div className="my-4 border-t border-gray-100" />

            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wide text-gray-600">
                    Filters
                  </span>
                  <InfoPopover
                    label="Filter Scope"
                    text="Controls filtering and sorting for the currently loaded search matches, including narrowing unified results by search criteria."
                  />
                </div>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="text-xs font-medium text-blue-600 hover:underline"
                  >
                    Reset filters
                  </button>
                )}
              </div>

              <div className="space-y-3 text-sm">
                <div>
                  <label
                    htmlFor="filter-match"
                    className="block text-xs font-medium text-gray-500 mb-1"
                  >
                    Search criteria
                  </label>
                  <select
                    id="filter-match"
                    value={matchFilter}
                    onChange={(event) => {
                      const next = event.target.value;
                      setMatchFilter(next);
                      if (next !== 'all') setExpandedSection(null);
                    }}
                    className="w-full rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-2 text-sm text-gray-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  >
                    <option value="all">All fields</option>
                    <option value="address">Address</option>
                    <option value="property-id">Property ID</option>
                    <option value="owner-entity">Owner / Legal entity</option>
                    <option value="group-id">Landlord Group ID</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="filter-year"
                    className="block text-xs font-medium text-gray-500 mb-1"
                  >
                    Year built
                  </label>
                  <select
                    id="filter-year"
                    value={yearFilter}
                    onChange={(event) => setYearFilter(event.target.value)}
                    className="w-full rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-2 text-sm text-gray-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  >
                    <option value="all">All years</option>
                    <option value="pre-1970">Before 1970</option>
                    <option value="1970-1989">1970–1989</option>
                    <option value="1990-2009">1990–2009</option>
                    <option value="2010-plus">2010 or newer</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="filter-units"
                    className="block text-xs font-medium text-gray-500 mb-1"
                  >
                    Est. units
                  </label>
                  <select
                    id="filter-units"
                    value={minUnitsFilter}
                    onChange={(event) => setMinUnitsFilter(event.target.value)}
                    className="w-full rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-2 text-sm text-gray-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  >
                    <option value="any">Any size</option>
                    <option value="4">4+ est. units</option>
                    <option value="10">10+ est. units</option>
                    <option value="20">20+ est. units</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="sort-results"
                    className="block text-xs font-medium text-gray-500 mb-1"
                  >
                    Sort by
                  </label>
                  <select
                    id="sort-results"
                    value={sortBy}
                    onChange={(event) => setSortBy(event.target.value)}
                    className="w-full rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-2 text-sm text-gray-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  >
                    <option value="relevance">Best match</option>
                    <option value="year-asc">Year built (oldest)</option>
                    <option value="year-desc">Year built (newest)</option>
                    <option value="units-desc">Est. units (high to low)</option>
                  </select>
                </div>

                <div className="pt-1">
                  <label className="inline-flex items-center gap-2 text-sm text-gray-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={groupOnly}
                      onChange={(event) => setGroupOnly(event.target.checked)}
                      className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span>Has landlord group ID</span>
                  </label>
                </div>
              </div>
            </div>
          </aside>

          {/* Main results column */}
          <div className="min-w-0">

        {showSplitOverview ? (
          totalVisible === 0 ? (
            <div className="rounded-xl border border-gray-200 bg-white p-8 text-center">
              <p className="font-medium text-gray-800">
                No loaded matches fit the selected filters.
              </p>
              <button
                type="button"
                onClick={resetAllFilters}
                className="mt-3 text-sm font-semibold text-blue-600 hover:underline"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {visibleTextResults.length > 0 && (
                <section className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div>
                      <h2 className="text-base font-bold text-gray-900">
                        Properties by Address, Owner, or ID
                      </h2>
                      <p className="text-xs text-gray-500">
                        {visibleTextResults.length}
                        {pagination.hasMore ? '+' : ''} matching properties
                      </p>
                    </div>
                  </div>
                  <div className="grid gap-3">
                    {visibleTextResults
                      .slice(0, 3)
                      .map((result) => renderResultCard(result, 'prop-preview'))}
                  </div>
                  {(visibleTextResults.length > 3 || pagination.hasMore) && (
                    <button
                      type="button"
                      onClick={() => setExpandedSection('properties')}
                      className="mt-3 w-full rounded-xl bg-gray-100 px-4 py-2.5 text-sm font-semibold text-gray-800 transition hover:bg-gray-200"
                    >
                      See all matching properties ({visibleTextResults.length}
                      {pagination.hasMore ? '+' : ''})
                    </button>
                  )}
                </section>
              )}

              {visibleGroupResults.length > 0 && (
                <section className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div>
                      <h2 className="text-base font-bold text-gray-900">
                        Landlord Group {normalizedQuery}
                      </h2>
                      <p className="text-xs text-gray-500">
                        {visibleGroupResults.length}
                        {groupSearchPagination.hasMore ? '+' : ''} properties sharing
                        Group ID {normalizedQuery}
                      </p>
                    </div>
                  </div>
                  <div className="grid gap-3">
                    {visibleGroupResults
                      .slice(0, 3)
                      .map((result) => renderResultCard(result, 'group-preview'))}
                  </div>
                  {(visibleGroupResults.length > 3 || groupSearchPagination.hasMore) && (
                    <button
                      type="button"
                      onClick={() => setMatchFilter('group-id')}
                      className="mt-3 w-full rounded-xl bg-gray-100 px-4 py-2.5 text-sm font-semibold text-gray-800 transition hover:bg-gray-200"
                    >
                      See all Group {normalizedQuery} properties (
                      {visibleGroupResults.length}
                      {groupSearchPagination.hasMore ? '+' : ''})
                    </button>
                  )}
                </section>
              )}
            </div>
          )
        ) : (
          <>
            {hasBothCategories && (
              <div className="mb-3 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setExpandedSection(null);
                    setMatchFilter('all');
                  }}
                  className="inline-flex items-center text-sm font-medium text-blue-700 hover:text-blue-800 hover:underline"
                >
                  <ArrowLeft className="w-4 h-4 mr-1" /> Back to all search sections
                </button>
                <span className="text-xs font-medium text-gray-500">
                  {showGroupOnlyList
                    ? `Landlord Group ${normalizedQuery}`
                    : 'Property matches'}
                </span>
              </div>
            )}

            {activeList.length === 0 ? (
              <div className="rounded-xl border border-gray-200 bg-white p-8 text-center">
                <p className="font-medium text-gray-800">
                  No loaded matches fit the selected filters.
                </p>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="mt-3 text-sm font-semibold text-blue-600 hover:underline"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <div className="grid gap-3">
                {activeList.map((result) =>
                  renderResultCard(
                    result,
                    showGroupOnlyList ? 'group-full' : 'prop-full',
                  ),
                )}
              </div>
            )}

            {activePagination.hasMore && (
              <div className="mt-6 text-center">
                <button
                  type="button"
                  onClick={onActiveLoadMore}
                  disabled={loadingMore}
                  className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 shadow-sm transition hover:border-blue-400 hover:text-blue-700 disabled:opacity-50"
                >
                  {loadingMore ? 'Loading more matches...' : 'Load more matches'}
                </button>
              </div>
            )}
          </>
        )}
          </div>
        </div>
      </div>
    );
  }

  const data = activeProperty;
  const otherGroupProperties = groupProperties.filter(
    (item) => item.propertyId !== data.propertyId || item.address !== data.address,
  );
  const ownershipSignals = [
    formatFlag(data.ownership.isOutOfState, 'Out-of-state owner', 'In-state owner'),
    formatFlag(data.ownership.isMomAndPop, 'Small / mom-and-pop indicator', null),
  ].filter(Boolean);

  return (
    <div className="w-full max-w-6xl mx-auto p-4 sm:p-6 lg:p-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4">
          {results.length + groupSearchResults.length > 1 && (
            <button
              type="button"
              onClick={() => {
                setInspectedProperty(null);
                setSelectedIndex(null);
              }}
              className="flex items-center text-blue-700 hover:text-blue-800 transition font-medium"
            >
              <ArrowLeft className="w-4 h-4 mr-1.5" /> Back to{' '}
              {results.length + groupSearchResults.length} matches
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center text-gray-500 hover:text-blue-600 transition font-medium"
          >
            <ArrowLeft className="w-4 h-4 mr-1.5" /> New Search
          </button>
        </div>

        {inspectedProperty && (
          <button
            type="button"
            onClick={() => setInspectedProperty(null)}
            className="text-sm font-medium text-gray-600 hover:text-blue-600 underline"
          >
            Return to search selection
          </button>
        )}
      </div>

      {isFakeMode && (
        <div className="mb-6 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Synthetic development data. This result is not a real property, owner,
          or public record.
        </div>
      )}

      {/* Mobile/Tablet Section Jump Strip */}
      <nav
        aria-label="Property sections"
        className="lg:hidden mb-6 flex items-center gap-2 overflow-x-auto pb-2"
      >
        {TOC_SECTIONS.map((section) => (
          <a
            key={section.id}
            href={`#${section.id}`}
            onClick={() => setActiveSection(section.id)}
            className={`whitespace-nowrap rounded-full border px-3 py-1 text-xs font-medium transition ${
              activeSection === section.id
                ? 'border-blue-600 bg-blue-50 text-blue-700'
                : 'border-gray-200 bg-white text-gray-600 hover:border-blue-300'
            }`}
          >
            {section.label}
          </a>
        ))}
      </nav>

      <div className="flex flex-col lg:flex-row gap-8 items-start">
        {/* Desktop Left ToC Sidebar */}
        <aside className="hidden lg:block w-56 shrink-0 sticky top-24">
          <nav
            aria-label="On this property"
            className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm"
          >
            <div className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-3">
              Sections
            </div>
            <ul className="space-y-1">
              {TOC_SECTIONS.map((section) => {
                const isActive = activeSection === section.id;
                return (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      onClick={() => setActiveSection(section.id)}
                      className={`block rounded-lg px-2.5 py-1.5 text-sm transition ${
                        isActive
                          ? 'bg-blue-50 font-semibold text-blue-700'
                          : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                      }`}
                    >
                      {section.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
        </aside>

        {/* Main Property Content */}
        <div className="flex-1 min-w-0 w-full flex flex-col gap-6">
          {/* Property Overview Header */}
          <section
            id="overview"
            className="scroll-mt-24 bg-white rounded-2xl shadow-sm border border-gray-200 p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-6"
          >
            <div className="w-full md:w-auto">
              <p className="text-xs font-semibold uppercase tracking-wide text-blue-700 mb-1">
                Property Overview
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 flex items-start sm:items-center gap-2 break-words">
                <Home className="w-6 h-6 sm:w-8 sm:h-8 text-blue-600 flex-shrink-0 mt-1 sm:mt-0" />
                <span>{data.address}</span>
              </h1>
              <div className="flex flex-wrap items-center gap-2 mt-3 text-sm text-gray-600">
                <span className="whitespace-nowrap px-2.5 py-0.5 bg-gray-100 rounded text-gray-700 font-medium">
                  Property ID: {data.propertyId}
                </span>
                {data.provenance?.county && (
                  <span className="whitespace-nowrap px-2.5 py-0.5 bg-gray-100 rounded text-gray-700">
                    {data.provenance.county} County
                  </span>
                )}
                <span className="whitespace-nowrap px-2.5 py-0.5 bg-gray-100 rounded text-gray-700">
                  {data.conditions.zoning}
                </span>
                <span className="inline-flex items-center gap-1 whitespace-nowrap px-2.5 py-0.5 bg-amber-50 border border-amber-200 rounded text-amber-900">
                  <span>
                    {data.conditions.units === 'N/A'
                      ? 'Units: Unknown'
                      : `${data.conditions.units} units (est.)`}
                  </span>
                  <InfoPopover
                    label="Estimated Units"
                    text="In the data pipeline, unit count is derived from appraisal building-use codes (1–4 units) or estimated from living square footage (rounded sqft / 900) and can be inflated."
                  />
                </span>
              </div>
            </div>

            {/* Undefined viability */}
            <div className="relative w-full md:w-auto min-w-[220px] overflow-hidden rounded-xl border border-gray-200 bg-gray-100 p-4">
              <div
                className="flex items-center gap-4 blur-[2px] opacity-40"
                aria-hidden="true"
              >
                <div className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-full border-4 border-gray-400 text-lg font-bold">
                  75
                </div>
                <div>
                  <div className="text-sm font-semibold uppercase tracking-wide">
                    Organizing Viability
                  </div>
                  <div className="font-bold">Undefined score</div>
                </div>
              </div>
              <div className="absolute inset-0 flex flex-col items-center justify-center p-2 text-center">
                <span className="rounded-md border border-gray-300 bg-white px-3 py-1 text-sm font-semibold text-gray-700 shadow-sm">
                  Not yet defined
                </span>
              </div>
            </div>
          </section>

          {/* Data Provenance & Verification */}
          {data.provenance && (
            <section
              id="provenance"
              className="scroll-mt-24 rounded-xl border border-gray-200 bg-white overflow-hidden shadow-sm"
            >
              <div className="bg-gray-50 px-6 py-4 border-b border-gray-100 flex items-center gap-2">
                <FileCheck2 className="w-5 h-5 text-blue-600" />
                <h2 className="text-lg font-semibold text-gray-800">
                  Data Provenance & Verification
                </h2>
                <InfoPopover
                  label="Data Provenance & Verification"
                  text="Shows which underlying dataset supplied these values, the tax-roll and filing years, and direct links to verify against county appraisal and Texas Comptroller records."
                />
              </div>
              <div className="px-6 py-2">
                <InfoRow label="Dataset Source">{data.provenance.source}</InfoRow>
                <InfoRow label="Record Freshness">
                  {data.provenance.freshness}
                </InfoRow>
                <InfoRow label="Original Public Records">
                  {data.provenance.appraisalRecordUrl ||
                  data.provenance.comptrollerRecordUrl ? (
                    <div className="flex flex-wrap gap-3">
                      {data.provenance.appraisalRecordUrl && (
                        <a
                          href={data.provenance.appraisalRecordUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/60 px-3 py-1.5 text-sm font-medium text-blue-700 hover:bg-blue-100/70"
                        >
                          Travis County Appraisal Record
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      {data.provenance.comptrollerRecordUrl && (
                        <a
                          href={data.provenance.comptrollerRecordUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/60 px-3 py-1.5 text-sm font-medium text-blue-700 hover:bg-blue-100/70"
                        >
                          Texas Comptroller Tax Record
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  ) : (
                    <span className="text-sm font-normal text-gray-600">
                      {isFakeMode
                        ? 'Omitted for synthetic development records (live Texas parcel and TTN records link directly to TCAD and Texas Comptroller).'
                        : 'No direct appraisal or Comptroller link could be built from this record.'}
                    </span>
                  )}
                </InfoRow>
              </div>
            </section>
          )}

          {/* Ownership & Legal */}
          <section
            id="ownership"
            className="scroll-mt-24 bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden"
          >
            <div className="bg-gray-50 px-6 py-4 border-b border-gray-100 flex items-center gap-2">
              <Shield className="w-5 h-5 text-gray-600" />
              <h2 className="text-lg font-semibold text-gray-800">
                Ownership & Legal
              </h2>
              <InfoPopover
                label="Ownership & Legal"
                text="County appraisal roll owners, scraped Comptroller/SOS filings, and statutory registered agents are listed separately because they often point to different entities and do not always identify the day-to-day property manager."
              />
            </div>
            <div className="px-6 py-2">
              <InfoRow
                label="Recorded Owner"
                hint="Primary owner name recorded on the county appraisal roll (owner_name)."
              >
                {data.ownership.recordedOwner || data.ownership.owner}
              </InfoRow>

              {data.ownership.scrapedOwner && (
                <InfoRow
                  label="Beneficial / Scraped Owner"
                  hint="Secondary name extracted from Texas Comptroller / Secretary of State filings (owner_name_scraped)."
                >
                  {data.ownership.scrapedOwner}
                </InfoRow>
              )}

              <InfoRow
                label="Legal Entity"
                hint="Corporate or LLC name from state franchise tax / SOS records (corp_business_name)."
              >
                {data.ownership.legalEntity ? (
                  <div>
                    <div>{data.ownership.legalEntity}</div>
                    {(data.ownership.sosStatus || data.ownership.sosFileNumber) && (
                      <div className="text-xs font-normal text-gray-500 mt-0.5">
                        {[
                          data.ownership.sosStatus &&
                            `TX SOS: ${data.ownership.sosStatus}`,
                          data.ownership.sosFileNumber &&
                            `File #${data.ownership.sosFileNumber}`,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    )}
                  </div>
                ) : (
                  <span className="text-gray-500">
                    No separate corporate entity listed
                  </span>
                )}
              </InfoRow>

              <InfoRow
                label="Listed / Registered Agent"
                hint="Statutory agent or mailing contact from appraisal/SOS records—not necessarily the property management company."
              >
                {data.ownership.listedAgent || data.ownership.registeredAgent ? (
                  <div>
                    <div>
                      {data.ownership.listedAgent ||
                        data.ownership.registeredAgent}
                    </div>
                    {data.ownership.listedAgent &&
                      data.ownership.registeredAgent &&
                      data.ownership.listedAgent !==
                        data.ownership.registeredAgent && (
                        <div className="text-xs font-normal text-gray-500 mt-0.5">
                          Registered agent: {data.ownership.registeredAgent}
                        </div>
                      )}
                  </div>
                ) : (
                  <span className="text-gray-500">
                    Not listed (management company unknown)
                  </span>
                )}
              </InfoRow>

              <InfoRow label="Last Purchase Date">
                {data.ownership.recentPurchase === 'N/A' ? (
                  <span className="text-gray-500">
                    Not available in appraisal export
                  </span>
                ) : (
                  data.ownership.recentPurchase
                )}
              </InfoRow>

              <InfoRow
                label="Property ID"
                hint="County appraisal parcel identifier (situs_pid)."
              >
                {data.propertyId}
              </InfoRow>

              <InfoRow
                label="Landlord Group ID"
                hint="Pipeline-derived cluster identifier linking properties with shared owners, mailing addresses, or agents (group_assign)."
              >
                {activeGroupId || (
                  <span className="text-gray-500">Not assigned to a group</span>
                )}
              </InfoRow>

              <InfoRow
                label="Ownership Signals"
                hint="Derived directly from dataset pipeline columns: is_financialized (corporate/LLC/investment keyword match in owner_name), is_owner_out_of_state (mailing state differs from TX), and is_mom_and_pop (owner-occupied residential parcel without financialized markers)."
              >
                <div className="space-y-1.5">
                  <div>{data.ownership.financials}</div>
                  {ownershipSignals.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {ownershipSignals.map((signal) => (
                        <span
                          key={signal}
                          className="rounded bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700"
                        >
                          {signal}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </InfoRow>
            </div>
          </section>

          {/* Other Properties Controlled by the Same Landlord / Group */}
          <section
            id="landlord-group"
            className="scroll-mt-24 bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden"
          >
            <div className="bg-gray-50 px-6 py-4 border-b border-gray-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-purple-600" />
                <h2 className="text-lg font-semibold text-gray-800">
                  Other Properties in This Landlord Group
                </h2>
                <InfoPopover
                  label="Landlord Group Clustering"
                  text="Properties are grouped by shared mailing addresses, registered agents, and entity links (group_assign). Grouping is heuristic and may miss related LLCs or occasionally over-group records sharing a statutory agent."
                />
              </div>
              {activeGroupId && (
                <span className="whitespace-nowrap rounded bg-purple-50 px-2.5 py-1 text-xs font-semibold text-purple-700 border border-purple-200">
                  {activeGroupId}
                </span>
              )}
            </div>

            <div className="p-6">
              {!activeGroupId ? (
                <p className="text-sm text-gray-500">
                  No landlord group ID is assigned to this property.
                </p>
              ) : groupLoading ? (
                <div className="flex items-center gap-2 text-sm text-gray-500">
                  <Loader2 className="w-4 h-4 animate-spin text-purple-600" />
                  <span>Loading linked properties in {activeGroupId}...</span>
                </div>
              ) : groupError ? (
                <p className="text-sm text-gray-500">
                  Could not load other properties in this group right now.
                </p>
              ) : otherGroupProperties.length === 0 ? (
                <p className="text-sm text-gray-600">
                  No other properties are linked to{' '}
                  <span className="font-semibold">{activeGroupId}</span> in this
                  dataset.
                </p>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm text-gray-600">
                    Found{' '}
                    <span className="font-semibold text-gray-900">
                      {otherGroupProperties.length}
                    </span>{' '}
                    other{' '}
                    {otherGroupProperties.length === 1
                      ? 'property'
                      : 'properties'}{' '}
                    sharing{' '}
                    <span className="font-semibold">{activeGroupId}</span>:
                  </p>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {otherGroupProperties.map((sibling) => (
                      <button
                        key={`${sibling.propertyId}-${sibling.address}`}
                        type="button"
                        onClick={() => setInspectedProperty(sibling)}
                        className="rounded-lg border border-gray-200 bg-gray-50/70 p-3.5 text-left transition hover:border-purple-400 hover:bg-purple-50/60"
                      >
                        <div className="font-semibold text-gray-900">
                          {sibling.address}
                        </div>
                        <div className="mt-1 text-xs text-gray-600">
                          Property ID {sibling.propertyId} ·{' '}
                          {sibling.conditions.units !== 'N/A'
                            ? `${sibling.conditions.units} est. units`
                            : 'Units unknown'}
                        </div>
                        <div className="mt-1 text-xs text-gray-500">
                          Entity:{' '}
                          {sibling.ownership.legalEntity ||
                            sibling.ownership.owner}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Property Conditions */}
          <section
            id="conditions"
            className="scroll-mt-24 bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden"
          >
            <div className="bg-gray-50 px-6 py-4 border-b border-gray-100 flex items-center gap-2">
              <FileText className="w-5 h-5 text-gray-600" />
              <h2 className="text-lg font-semibold text-gray-800">
                Property Conditions
              </h2>
            </div>
            <div className="px-6 py-2">
              <InfoRow
                label="Estimated Units"
                hint="Derived from appraisal state codes or square footage (sqft / 900); verify against appraisal/site records before citing."
              >
                {data.conditions.units === 'N/A'
                  ? 'N/A'
                  : `${data.conditions.units} (unverified)`}
              </InfoRow>
              <InfoRow label="Year Built">{data.conditions.yearBuilt}</InfoRow>
              <InfoRow label="Total Living Area">
                {data.conditions.totalArea}
              </InfoRow>
              <InfoRow label="State Tax / Land Code">
                {data.conditions.zoning}
              </InfoRow>
            </div>
          </section>

          {/* Neighborhood Stats */}
          <section
            id="neighborhood"
            className="scroll-mt-24 bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden"
          >
            <div className="bg-gray-50 px-6 py-4 border-b border-gray-100 flex items-center gap-2">
              <Map className="w-5 h-5 text-purple-600" />
              <h2 className="text-lg font-semibold text-gray-800">
                Neighborhood Context (Census / Zip)
              </h2>
              <InfoPopover
                label="Neighborhood Context"
                text="Area-level landlord concentration (HHI) and CDC Social Vulnerability Index percentiles for the surrounding census tract or zip code—not property-specific measurements."
              />
            </div>
            <div className="px-6 py-2">
              <InfoRow label="Landlord Concentration (HHI Rank)">
                {data.socioEconomic.hhiRank}
              </InfoRow>
              <InfoRow label="Social Vulnerability (CDC RPL)">
                {data.socioEconomic.rplThemes}
              </InfoRow>
            </div>
          </section>

          {/* Pending / Unintegrated Data */}
          <section
            id="unintegrated"
            className="scroll-mt-24 bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden"
          >
            <div className="bg-gray-50 px-6 py-4 border-b border-gray-100 flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-amber-600" />
              <h2 className="text-lg font-semibold text-gray-800">
                Conditions & Risk Feeds (Not Yet Integrated)
              </h2>
              <InfoPopover
                label="Unintegrated Feeds"
                text="These datasets are not integrated into property records yet. Showing 'Not yet integrated' avoids implying zero code complaints, evictions, or lawsuits."
              />
            </div>
            <div className="p-6">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  'Code Complaints',
                  'Inspection Results',
                  'Eviction Filings',
                  'Known Lawsuits',
                  'Rent Increases',
                ].map((item) => (
                  <div
                    key={item}
                    className="rounded-lg border border-dashed border-gray-300 bg-gray-50 px-4 py-3"
                  >
                    <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                      {item}
                    </div>
                    <div className="mt-1 text-sm font-medium text-gray-700">
                      Not yet integrated
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Organizing */}
          <section
            id="organizing"
            className="scroll-mt-24 bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden"
          >
            <div className="bg-blue-600 px-6 py-4 border-b border-blue-700 flex items-center gap-2">
              <Users className="w-5 h-5 text-white" />
              <h2 className="text-lg font-semibold text-white">
                Organizing Potential
              </h2>
            </div>
            <div className="px-6 py-4">
              <div className="relative overflow-hidden rounded-lg bg-blue-50 p-4">
                <div
                  className="flex items-center justify-between blur-[2px] opacity-40"
                  aria-hidden="true"
                >
                  <div>
                    <div className="text-2xl font-bold text-blue-700">
                      {data.organizing.contacts}
                    </div>
                    <div className="text-xs text-blue-600 font-semibold uppercase">
                      Existing Leads
                    </div>
                  </div>
                  <Users className="w-6 h-6 text-blue-300" />
                </div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="rounded-md border border-blue-200 bg-white px-3 py-1.5 text-sm font-semibold text-blue-700 shadow-sm">
                    CRM data: Not yet integrated
                  </span>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
