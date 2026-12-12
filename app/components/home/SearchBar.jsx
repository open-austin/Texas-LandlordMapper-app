import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { useNavigate } from 'react-router';

export default function SearchBar() {
  const [term, setTerm] = useState('');
  const [error, setError] = useState('');
  const [searchMode, setSearchMode] = useState('all');
  const navigate = useNavigate();

  const handleSearch = (event) => {
    event.preventDefault();
    const normalizedTerm = term.trim();

    if (normalizedTerm.length < 3) {
      setError('Enter at least 3 characters.');
      return;
    }

    setError('');
    navigate(`/results?q=${encodeURIComponent(normalizedTerm)}&mode=${encodeURIComponent(searchMode)}`);
  };

  return (
    <form
      onSubmit={handleSearch}
      className="flex flex-col sm:flex-row items-start gap-4 w-full"
    >
      <div className="relative flex-grow w-full">
        <label htmlFor="search-mode" className="sr-only">
          Search by
        </label>
        <select
          id="search-mode"
          value={searchMode}
          onChange={(event) => setSearchMode(event.target.value)}
          className="absolute left-2 top-1.5 z-10 h-9 rounded-lg border-0 bg-gray-50 px-2 text-sm text-gray-700 outline-none focus:ring-2 focus:ring-blue-100"
        >
          <option value="all">All fields</option>
          <option value="address">Address</option>
          <option value="property-id">Property ID</option>
          <option value="owner">Owner</option>
          <option value="entity">Legal entity</option>
        </select>
        <input
          type="text"
          placeholder="Search records..."
          className="w-full h-12 pl-36 pr-4 border-2 border-gray-200 rounded-xl shadow-sm focus:ring-4 focus:ring-blue-100 focus:border-blue-500 outline-none transition duration-200 text-base"
          value={term}
          onChange={(event) => {
            setTerm(event.target.value);
            if (error) setError('');
          }}
          minLength={3}
          aria-describedby={error ? 'search-error' : undefined}
          required
        />
        <Search className="w-5 h-5 text-gray-400 absolute left-4 top-6 -translate-y-1/2" />
        {error && (
          <p id="search-error" className="mt-2 text-sm text-red-600 text-left">
            {error}
          </p>
        )}
      </div>

      <button
        type="submit"
        className="w-full sm:w-auto h-12 px-8 bg-blue-600 text-white font-semibold text-base rounded-xl shadow-md hover:bg-blue-700 transition duration-150 flex items-center justify-center gap-2"
      >
        <Search className="w-5 h-5" />
        <span>Search</span>
      </button>
    </form>
  );
}
