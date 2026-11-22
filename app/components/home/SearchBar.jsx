import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { useNavigate } from 'react-router';

export default function SearchBar() {
  const [term, setTerm] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleSearch = (event) => {
    event.preventDefault();
    const normalizedTerm = term.trim();

    if (normalizedTerm.length < 3) {
      setError('Enter at least 3 characters.');
      return;
    }

    setError('');
    navigate(`/results?q=${encodeURIComponent(normalizedTerm)}`);
  };

  return (
    <form
      onSubmit={handleSearch}
      className="flex flex-col sm:flex-row items-start gap-4 w-full"
    >
      <div className="relative flex-grow w-full">
        <input
          type="text"
          placeholder="Enter address, property ID or owner name..."
          className="w-full h-12 pl-12 pr-4 border-2 border-gray-200 rounded-xl shadow-sm focus:ring-4 focus:ring-blue-100 focus:border-blue-500 outline-none transition duration-200 text-base"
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
