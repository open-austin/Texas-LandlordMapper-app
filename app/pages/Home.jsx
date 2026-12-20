import React from 'react';
import SearchBar from '../components/home/SearchBar'; 

export default function Home() {
  return (
    <div className="flex-grow flex items-center justify-center p-4 min-h-[60vh]">
      <div className="w-full max-w-2xl text-center">
        <h1 className="text-4xl sm:text-5xl font-extrabold text-gray-900 mb-4">
          Find the Owner. Know the Property.
        </h1>
        <p className="text-lg text-gray-500 mb-10">
          Search Texas property records by address, property ID, group ID, owner, or legal entity.
        </p>
        <SearchBar />
      </div>
    </div>
  );
}