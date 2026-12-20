import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { useNavigate } from 'react-router';
import {
  SEARCH_FIELD_OPTIONS,
  buildResultsUrl,
  getSearchFieldConfig,
  normalizeSearchField,
} from '../../services/searchFields';

export default function SearchBar({
  initialValue = '',
  initialField = 'all',
  compact = false,
}) {
  const [term, setTerm] = useState(initialValue);
  const [field, setField] = useState(normalizeSearchField(initialField));
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    setTerm(initialValue);
  }, [initialValue]);

  useEffect(() => {
    setField(normalizeSearchField(initialField));
  }, [initialField]);

  const fieldConfig = getSearchFieldConfig(field);

  const handleSearch = (event) => {
    event.preventDefault();
    const normalizedTerm = term.trim();

    if (normalizedTerm.length < fieldConfig.minLength) {
      setError(
        fieldConfig.minLength === 1
          ? 'Enter at least 1 character.'
          : `Enter at least ${fieldConfig.minLength} characters.`,
      );
      return;
    }

    setError('');
    navigate(buildResultsUrl(normalizedTerm, fieldConfig.value));
  };

  const inputHeightClass = compact ? 'h-10 text-sm' : 'h-12 text-base';
  const iconTopClass = compact ? 'top-5' : 'top-6';
  const buttonClass = compact ? 'h-10 px-5 text-sm' : 'h-12 px-8 text-base';

  return (
    <form
      onSubmit={handleSearch}
      className="flex flex-col sm:flex-row items-start gap-3 w-full"
    >
      <div className="w-full sm:w-44 shrink-0">
        <label htmlFor="search-field" className="sr-only">
          Search field
        </label>
        <select
          id="search-field"
          value={fieldConfig.value}
          onChange={(event) => {
            setField(normalizeSearchField(event.target.value));
            if (error) setError('');
          }}
          className={`w-full ${inputHeightClass} px-3 border-2 border-gray-200 rounded-xl shadow-sm bg-white text-gray-700 font-medium focus:ring-4 focus:ring-blue-100 focus:border-blue-500 outline-none transition duration-200`}
        >
          {SEARCH_FIELD_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div className="relative flex-grow w-full">
        <label htmlFor="property-search" className="sr-only">
          {fieldConfig.placeholder}
        </label>
        <input
          id="property-search"
          type="text"
          placeholder={fieldConfig.placeholder}
          className={`w-full ${inputHeightClass} pl-11 pr-4 border-2 border-gray-200 rounded-xl shadow-sm focus:ring-4 focus:ring-blue-100 focus:border-blue-500 outline-none transition duration-200 bg-white`}
          value={term}
          onChange={(event) => {
            setTerm(event.target.value);
            if (error) setError('');
          }}
          minLength={fieldConfig.minLength}
          aria-describedby={error ? 'search-error' : undefined}
          required
        />
        <Search className={`w-5 h-5 text-gray-400 absolute left-3.5 ${iconTopClass} -translate-y-1/2`} />
        {error && (
          <p id="search-error" className="mt-2 text-sm text-red-600 text-left">
            {error}
          </p>
        )}
      </div>

      <button
        type="submit"
        className={`w-full sm:w-auto ${buttonClass} bg-blue-600 text-white font-semibold rounded-xl shadow-md hover:bg-blue-700 transition duration-150 flex items-center justify-center gap-2`}
      >
        <Search className="w-4 h-4" />
        <span>Search</span>
      </button>
    </form>
  );
}
