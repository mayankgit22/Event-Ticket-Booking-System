import { FormEvent, useState } from 'react';
import { EventSearchFilters } from '../types';

interface EventSearchBarProps {
  onSearch: (filters: EventSearchFilters) => void;
  onReset: () => void;
  isLoading: boolean;
}

const initialFilters: EventSearchFilters = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

export function EventSearchBar({ onSearch, onReset, isLoading }: EventSearchBarProps) {
  const [filters, setFilters] = useState<EventSearchFilters>(initialFilters);

  const handleChange = (field: keyof EventSearchFilters, value: string) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSearch(filters);
  };

  const handleClear = () => {
    setFilters(initialFilters);
    onReset();
  };

  const inputClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder-slate-400';

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="search-name" className="mb-1 block text-xs font-medium text-slate-600">
            Event Name
          </label>
          <input
            id="search-name"
            type="text"
            value={filters.name ?? ''}
            onChange={(e) => handleChange('name', e.target.value)}
            placeholder="e.g. TypeScript"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="search-venue" className="mb-1 block text-xs font-medium text-slate-600">
            Venue
          </label>
          <input
            id="search-venue"
            type="text"
            value={filters.venue ?? ''}
            onChange={(e) => handleChange('venue', e.target.value)}
            placeholder="e.g. Bengaluru"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="search-category" className="mb-1 block text-xs font-medium text-slate-600">
            Category
          </label>
          <input
            id="search-category"
            type="text"
            value={filters.category ?? ''}
            onChange={(e) => handleChange('category', e.target.value)}
            placeholder="e.g. Music, Technology"
            className={inputClass}
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="search-min-price" className="mb-1 block text-xs font-medium text-slate-600">
              Min Price ($)
            </label>
            <input
              id="search-min-price"
              type="number"
              min={0}
              value={filters.minPrice ?? ''}
              onChange={(e) => handleChange('minPrice', e.target.value)}
              placeholder="0"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="search-max-price" className="mb-1 block text-xs font-medium text-slate-600">
              Max Price ($)
            </label>
            <input
              id="search-max-price"
              type="number"
              min={0}
              value={filters.maxPrice ?? ''}
              onChange={(e) => handleChange('maxPrice', e.target.value)}
              placeholder="500"
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label htmlFor="search-start-date" className="mb-1 block text-xs font-medium text-slate-600">
            Start Date
          </label>
          <input
            id="search-start-date"
            type="date"
            value={filters.startDate ?? ''}
            onChange={(e) => handleChange('startDate', e.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="search-end-date" className="mb-1 block text-xs font-medium text-slate-600">
            End Date
          </label>
          <input
            id="search-end-date"
            type="date"
            value={filters.endDate ?? ''}
            onChange={(e) => handleChange('endDate', e.target.value)}
            className={inputClass}
          />
        </div>

        <div className="flex items-end gap-2 sm:col-span-2">
          <button
            type="submit"
            disabled={isLoading}
            className="flex-1 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors cursor-pointer"
          >
            {isLoading ? 'Searching...' : 'Search Events'}
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            Reset
          </button>
        </div>
      </div>
    </form>
  );
}
