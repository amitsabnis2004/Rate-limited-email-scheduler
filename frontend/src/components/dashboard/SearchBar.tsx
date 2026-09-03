'use client';

import React, { useState, useEffect } from 'react';
import { Search, SlidersHorizontal, RotateCw, X } from 'lucide-react';

interface SearchBarProps {
  onSearch: (query: string) => void;
  onRefresh: () => void;
  loading?: boolean;
}

export function SearchBar({ onSearch, onRefresh, loading }: SearchBarProps) {
  const [query, setQuery] = useState('');

  // 300ms debounce for smooth Elasticsearch querying
  useEffect(() => {
    const timer = setTimeout(() => {
      onSearch(query);
    }, 300);
    return () => clearTimeout(timer);
  }, [query, onSearch]);

  return (
    <div className="flex items-center gap-3 w-full max-w-2xl">
      {/* Pill Search Input matching Figma */}
      <div className="relative flex-1 flex items-center">
        <Search className="w-4 h-4 text-gray-400 absolute left-3.5 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search"
          className="w-full pl-10 pr-9 py-2 rounded-full bg-[#F4F5F7] border border-transparent text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none focus:bg-white focus:border-emerald-500 transition-colors"
        />
        {query && (
          <button
            onClick={() => setQuery('')}
            className="absolute right-3 p-0.5 text-gray-400 hover:text-gray-600 rounded-full cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Filter Button */}
      <button
        title="Filter"
        className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-full transition-colors cursor-pointer"
      >
        <SlidersHorizontal className="w-4 h-4" />
      </button>

      {/* Refresh Button */}
      <button
        title="Refresh list"
        onClick={onRefresh}
        className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-full transition-colors cursor-pointer"
      >
        <RotateCw className={`w-4 h-4 ${loading ? 'animate-spin text-emerald-600' : ''}`} />
      </button>
    </div>
  );
}
