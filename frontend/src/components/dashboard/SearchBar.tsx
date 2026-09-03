'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Search, SlidersHorizontal, RotateCw, X, Check } from 'lucide-react';

export type EmailFilterOption = 'all' | 'starred' | 'rescheduled' | 'failed';

interface SearchBarProps {
  onSearch: (query: string) => void;
  onRefresh: () => void;
  activeFilter?: EmailFilterOption;
  onSelectFilter?: (filter: EmailFilterOption) => void;
  loading?: boolean;
}

export function SearchBar({
  onSearch,
  onRefresh,
  activeFilter = 'all',
  onSelectFilter,
  loading,
}: SearchBarProps) {
  const [query, setQuery] = useState('');
  const [filterDropdownOpen, setFilterDropdownOpen] = useState(false);

  // Store onSearch in a ref so the debounce effect only re-fires when `query` changes,
  // not when the parent re-renders and passes a new callback reference.
  const onSearchRef = useRef(onSearch);
  useEffect(() => { onSearchRef.current = onSearch; }, [onSearch]);

  // 300ms debounce for smooth Elasticsearch querying
  useEffect(() => {
    const timer = setTimeout(() => {
      onSearchRef.current(query);
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  const filterLabels: Record<EmailFilterOption, string> = {
    all: 'All Emails',
    starred: 'Starred Only',
    rescheduled: 'Rescheduled (Rate Limited)',
    failed: 'Failed Dispatches',
  };

  return (
    <div className="flex items-center gap-3 w-full max-w-2xl relative">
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

      {/* Filter Button with Dropdown */}
      <div className="relative">
        <button
          title="Filter emails"
          onClick={() => setFilterDropdownOpen(!filterDropdownOpen)}
          className={`p-2 rounded-full transition-colors cursor-pointer flex items-center gap-1 ${
            activeFilter !== 'all'
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'text-gray-400 hover:text-gray-700 hover:bg-gray-100'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
          {activeFilter !== 'all' && (
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
          )}
        </button>

        {/* Filter Dropdown Menu */}
        {filterDropdownOpen && (
          <div className="absolute top-full right-0 mt-1.5 w-52 bg-white rounded-xl border border-gray-100 shadow-xl py-1.5 z-50 animate-in fade-in zoom-in-95 text-xs select-none">
            <div className="px-3 py-1.5 text-[10px] font-bold text-gray-400 uppercase tracking-wider border-b border-gray-50">
              Filter By
            </div>
            {(['all', 'starred', 'rescheduled', 'failed'] as EmailFilterOption[]).map((opt) => (
              <button
                key={opt}
                onClick={() => {
                  onSelectFilter?.(opt);
                  setFilterDropdownOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-2 text-left hover:bg-gray-50 transition-colors cursor-pointer ${
                  activeFilter === opt ? 'text-emerald-700 font-semibold bg-emerald-50/50' : 'text-gray-700'
                }`}
              >
                <span>{filterLabels[opt]}</span>
                {activeFilter === opt && <Check className="w-3.5 h-3.5 text-emerald-600" />}
              </button>
            ))}
          </div>
        )}
      </div>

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
