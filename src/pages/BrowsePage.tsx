import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { ItemCard } from '../components/ItemCard.tsx';
import { ErrorBanner, LoadingState } from '../components/FeedbackStates.tsx';
import { browseItems } from '../services/itemsService.ts';
import { ItemSummary } from '../types.ts';
import { friendlyErrorMessage } from '../utils/format.ts';

export function BrowsePage({
  defaultType,
  initialSearch,
  onNavigate,
}: {
  defaultType: 'lost' | 'found';
  initialSearch: string;
  onNavigate: (path: string) => void;
}) {
  const { meta, isConfigured } = useAuth();
  const params = new URLSearchParams(initialSearch);

  const [itemType, setItemType] = useState<'all' | 'lost' | 'found'>(defaultType);
  const [q, setQ] = useState(params.get('q') || '');
  const [categoryId, setCategoryId] = useState(params.get('category_id') || '');
  const [location, setLocation] = useState('');
  const [date, setDate] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState<'newest' | 'oldest' | 'name'>('newest');
  const [includeClosed, setIncludeClosed] = useState(false);
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<ItemSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setItemType(defaultType);
    setPage(1);
    setStatus('');
  }, [defaultType]);

  useEffect(() => {
    let active = true;
    if (!isConfigured) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');

    browseItems({
      type: itemType,
      q,
      categoryId,
      location,
      date,
      status,
      sort,
      includeClosed,
      page,
      limit: 9,
    })
      .then((res) => {
        if (!active) return;
        setItems(res.items);
        setTotal(res.total);
        setTotalPages(res.totalPages);
      })
      .catch((err) => {
        if (!active) return;
        setError(friendlyErrorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isConfigured, itemType, q, categoryId, location, date, status, sort, includeClosed, page]);

  const clearFilters = () => {
    setQ('');
    setCategoryId('');
    setLocation('');
    setDate('');
    setStatus('');
    setSort('newest');
    setIncludeClosed(false);
    setPage(1);
  };

  const statusOptions =
    itemType === 'lost'
      ? ['Active', 'Possible Match', 'Recovered', 'Closed']
      : itemType === 'found'
        ? ['Available', 'Claim Pending', 'Verified', 'Returned', 'Unclaimed']
        : ['Active', 'Possible Match', 'Available', 'Claim Pending', 'Verified', 'Recovered', 'Returned', 'Unclaimed'];

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
            {itemType === 'lost'
              ? 'Browse Lost Items'
              : itemType === 'found'
                ? 'Browse Found Items'
                : 'Browse All Items'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Search verified lost and found submissions by item name, category, location, date, or status.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start sm:self-auto">
          {(
            [
              { key: 'found', label: 'Found Items' },
              { key: 'lost', label: 'Lost Items' },
              { key: 'all', label: 'All Items' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setItemType(tab.key);
                setStatus('');
                setPage(1);
              }}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                itemType === tab.key ? 'bg-white text-[#0F172A] shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search item name, keyword, or ID (e.g. FND-2026)..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <select
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="">All Categories</option>
            {meta.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={location}
            onChange={(e) => {
              setLocation(e.target.value);
              setPage(1);
            }}
            placeholder="Filter location (Library, Gate...)"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />

          <input
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white"
            >
              <option value="">Active Statuses Only</option>
              {statusOptions.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as 'newest' | 'oldest' | 'name')}
              className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white"
            >
              <option value="newest">Sort: Newest First</option>
              <option value="oldest">Sort: Oldest First</option>
              <option value="name">Sort: Item Name (A-Z)</option>
            </select>

            <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={includeClosed}
                onChange={(e) => {
                  setIncludeClosed(e.target.checked);
                  setPage(1);
                }}
                className="rounded border-slate-300"
              />
              <span>Include recovered &amp; closed items</span>
            </label>
          </div>

          <div className="flex items-center gap-4">
            <span className="text-xs text-slate-500 tabular-nums">{total} matching records</span>
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-[#0D9488] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear Filters</span>
            </button>
          </div>
        </div>
      </div>

      {error ? (
        <ErrorBanner message={error} />
      ) : loading ? (
        <LoadingState count={6} />
      ) : items.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <h2 className="font-display text-lg font-semibold text-[#0F172A]">No matching items found</h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            {isConfigured
              ? 'Try clearing one or more filters, searching by a broader keyword, or filing a new lost/found report.'
              : 'Connect your Supabase project in .env and run the SQL migrations to query live records.'}
          </p>
          <div className="pt-2 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={clearFilters}
              className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Reset Filters
            </button>
            <button
              type="button"
              onClick={() => onNavigate(itemType === 'lost' ? '/report-lost' : '/report-found')}
              className="px-4 py-2 text-xs font-semibold bg-[#0F172A] text-white rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              Report an Item
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {items.map((item) => (
              <ItemCard key={`${item.item_type}-${item.id}`} item={item} onNavigate={onNavigate} />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-4">
              <span className="text-xs text-slate-600 tabular-nums">
                Page {page} of {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 rounded-lg disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 rounded-lg disabled:opacity-40 cursor-pointer"
                >
                  <span>Next</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
