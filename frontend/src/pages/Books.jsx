import React, { useEffect, useState, useCallback, useMemo, memo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { fetchBooks, buildBookQueryParams, setFilter, setPage, resetFilters } from '../store/slices/booksSlice';
import BookCard from '../components/BookCard';
import BookCardSkeleton from '../components/BookCardSkeleton';
import { SlidersHorizontal, RotateCcw, X, Filter, AlertCircle, RefreshCw } from 'lucide-react';
import SEOHead from '../components/SEOHead';

const CATEGORIES = [
  'All',
  'Fiction',
  'Self-Help',
  'Technology',
  'History',
  'Science',
  'Biography',
  'Non-Fiction',
  'Business',
  'finance',
  'Civil Services',
  'Beauty',
  'yoga',
  'journary ',
  'kids',
  'sociascnice'
];

// Memoized Filter Sidebar Component
const FilterSection = memo(
  ({
    filters,
    isDebouncing,
    onCategoryChange,
    onPriceChange,
    onReset,
  }) => (
    <div className="space-y-6">
      <div className="flex items-center justify-between pb-3 border-b border-gray-200">
        <div className="flex items-center gap-2">
          <SlidersHorizontal size={18} />
          <h3 className="font-extrabold text-base text-gray-900 font-display">Filters</h3>
        </div>
        <button
          onClick={onReset}
          className="text-xs font-bold text-blue-600 hover:text-blue-800 uppercase tracking-wider"
        >
          Clear All
        </button>
      </div>

      {/* Category List */}
      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-3">
          Category / Genre
        </h4>
        <ul className="space-y-2">
          {CATEGORIES.map((cat) => (
            <li key={cat}>
              <label className="flex items-center gap-2.5 text-xs sm:text-sm text-gray-700 hover:text-black cursor-pointer select-none">
                <input
                  type="radio"
                  name="categoryFilter"
                  checked={filters.category === cat}
                  onChange={() => onCategoryChange(cat)}
                  className="accent-black w-4 h-4 cursor-pointer"
                />
                <span className={filters.category === cat ? 'font-bold text-black' : ''}>
                  {cat === 'All' ? 'All Genres' : cat}
                </span>
              </label>
            </li>
          ))}
        </ul>
      </div>

      {/* Price Filter with Debounced Input */}
      <div className="pt-4 border-t border-gray-100">
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500">
            Price Range (₹)
          </h4>
          {isDebouncing && (
            <span className="text-[10px] font-bold text-amber-600 animate-pulse">
              Updating...
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="number"
            placeholder="Min"
            value={filters.minPrice}
            onChange={(e) => onPriceChange('minPrice', e.target.value)}
            className="w-full px-2.5 py-1.5 bg-slate-50 border border-gray-300 rounded text-xs focus:outline-none focus:border-black"
          />
          <span className="text-xs text-gray-400">to</span>
          <input
            type="number"
            placeholder="Max"
            value={filters.maxPrice}
            onChange={(e) => onPriceChange('maxPrice', e.target.value)}
            className="w-full px-2.5 py-1.5 bg-slate-50 border border-gray-300 rounded text-xs focus:outline-none focus:border-black"
          />
        </div>
      </div>
    </div>
  )
);

FilterSection.displayName = 'FilterSection';

const Books = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [isDebouncing, setIsDebouncing] = useState(false);
  const dispatch = useDispatch();
  const { books, totalBooks, currentPage, totalPages, loading, error, filters } = useSelector(
    (state) => state.books
  );

  const hasMountedRef = useRef(false);
  const lastFetchedKeyRef = useRef('');

  // Sync URL query params
  useEffect(() => {
    const urlCategory = searchParams.get('category');
    const urlSearch = searchParams.get('search');

    const updates = {};
    if (urlCategory && urlCategory !== filters.category) {
      updates.category = urlCategory;
    }
    if (urlSearch !== null && urlSearch !== filters.search) {
      updates.search = urlSearch;
    }
    if (Object.keys(updates).length > 0) {
      dispatch(setFilter(updates));
    }
  }, [searchParams, dispatch, filters.category, filters.search]);

  // Fetch immediately on mount/page/category/sort; debounce only text/price inputs
  useEffect(() => {
    const queryParams = buildBookQueryParams(filters, currentPage);
    const queryKey = JSON.stringify(queryParams);
    if (lastFetchedKeyRef.current === queryKey) {
      return;
    }

    let activePromise = null;
    const shouldDebounce = hasMountedRef.current && (filters.search || filters.minPrice !== '' || filters.maxPrice !== '');
    hasMountedRef.current = true;

    const runFetch = () => {
      lastFetchedKeyRef.current = queryKey;
      activePromise = dispatch(fetchBooks(queryParams));
      activePromise.finally(() => {
        setIsDebouncing(false);
      });
    };

    if (shouldDebounce) {
      setIsDebouncing(true);
      const timer = setTimeout(runFetch, 300);
      return () => {
        clearTimeout(timer);
        if (activePromise?.abort) activePromise.abort();
      };
    }

    runFetch();
    return () => {
      if (activePromise?.abort) activePromise.abort();
    };
  }, [dispatch, filters, currentPage]);

  const handleCategoryChange = useCallback(
    (cat) => {
      dispatch(setFilter({ category: cat }));
      const newParams = new URLSearchParams(searchParams);
      if (cat === 'All') {
        newParams.delete('category');
      } else {
        newParams.set('category', cat);
      }
      setSearchParams(newParams);
      setMobileFilterOpen(false);
    },
    [dispatch, searchParams, setSearchParams]
  );

  const handleSortChange = useCallback(
    (e) => {
      dispatch(setFilter({ sort: e.target.value }));
    },
    [dispatch]
  );

  const handlePriceChange = useCallback(
    (field, val) => {
      dispatch(setFilter({ [field]: val }));
    },
    [dispatch]
  );

  const handleReset = useCallback(() => {
    dispatch(resetFilters());
    setSearchParams({});
    setMobileFilterOpen(false);
  }, [dispatch, setSearchParams]);

  const categoryTitle = useMemo(
    () => (filters.category !== 'All' ? filters.category : 'All Books'),
    [filters.category]
  );

  return (
    <>
      <SEOHead
        title="Browse eBooks – Fiction, Technology, Self-Help & More"
        description="Browse 10,000+ digital eBooks on redkitindia. Instant download PDF & EPUB books across Fiction, Technology, Self-Help, History, Science and more. DRM-free, read offline."
        canonical="/books"
        ogType="website"
        structuredData={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          "@id": "https://www.redkitindia.com/books#webpage",
          "url": "https://www.redkitindia.com/books",
          "name": "Browse eBooks | redkitindia",
          "description": "Browse thousands of digital eBooks across all genres",
          "breadcrumb": {
            "@type": "BreadcrumbList",
            "itemListElement": [
              { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://www.redkitindia.com" },
              { "@type": "ListItem", "position": 2, "name": "Books", "item": "https://www.redkitindia.com/books" }
            ]
          }
        }}
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 min-h-[calc(100vh-140px)]">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Desktop Filter Sidebar */}
        <aside className="hidden lg:block lg:col-span-3 bg-white p-5 rounded-xl border border-gray-200 shadow-sm sticky top-24">
          <FilterSection
            filters={filters}
            isDebouncing={isDebouncing}
            onCategoryChange={handleCategoryChange}
            onPriceChange={handlePriceChange}
            onReset={handleReset}
          />
        </aside>

        {/* Mobile Filter Drawer Modal */}
        {mobileFilterOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setMobileFilterOpen(false)}
            />
            <div className="relative ml-auto w-full max-w-xs bg-white h-full p-6 shadow-2xl flex flex-col z-10 overflow-y-auto">
              <div className="flex items-center justify-between pb-3 border-b border-gray-200 mb-4">
                <h3 className="font-extrabold text-lg">Filters</h3>
                <button
                  onClick={() => setMobileFilterOpen(false)}
                  className="p-1 rounded-lg hover:bg-gray-100"
                >
                  <X size={20} />
                </button>
              </div>
              <FilterSection
                filters={filters}
                isDebouncing={isDebouncing}
                onCategoryChange={handleCategoryChange}
                onPriceChange={handlePriceChange}
                onReset={handleReset}
              />
              <button
                onClick={() => setMobileFilterOpen(false)}
                className="mt-8 w-full bg-black text-white py-2.5 rounded-lg font-bold text-sm"
              >
                Apply Filters
              </button>
            </div>
          </div>
        )}

        {/* Main Catalog Area */}
        <section className="lg:col-span-9 space-y-4 min-h-[620px] flex flex-col">
          {/* Top Bar with Sort & Mobile Filter Toggle */}
          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-gray-900 font-display">
                {categoryTitle}
              </h2>
              <p className="text-xs text-gray-500">
                Showing {books.length} of {totalBooks} items
                {filters.search && ` for "${filters.search}"`}
              </p>
            </div>

            <div className="flex items-center justify-between w-full sm:w-auto gap-3">
              {/* Mobile Filter Button */}
              <button
                onClick={() => setMobileFilterOpen(true)}
                className="lg:hidden flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 rounded-lg text-xs font-bold"
              >
                <Filter size={14} />
                <span>Filters</span>
              </button>

              {/* Sort Select */}
              <div className="flex items-center gap-2 ml-auto sm:ml-0">
                <span className="text-xs font-bold text-gray-500 whitespace-nowrap">
                  Sort By:
                </span>
                <select
                  value={filters.sort}
                  onChange={handleSortChange}
                  className="bg-white border border-gray-300 rounded-lg px-2.5 py-1.5 text-xs font-bold focus:outline-none focus:border-black"
                >
                  <option value="featured">Featured First</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="rating">Highest Rated</option>
                  <option value="newest">Newest Arrivals</option>
                </select>
              </div>
            </div>
          </div>

          {/* Book Cards Grid with Loading Skeletons */}
          {loading || isDebouncing ? (
            <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-3 gap-4 sm:gap-6 min-h-[520px] content-start">
              {Array.from({ length: 6 }).map((_, idx) => (
                <BookCardSkeleton key={idx} />
              ))}
            </div>
          ) : error ? (
            <div className="bg-white rounded-xl border border-red-200 p-8 sm:p-12 text-center space-y-4 flex-1 flex flex-col items-center justify-center min-h-[480px]">
              <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center">
                <AlertCircle size={24} />
              </div>
              <h3 className="text-lg font-extrabold text-gray-900">Unable to load books</h3>
              <p className="text-xs text-red-600 max-w-sm mx-auto">{error}</p>
              <button
                type="button"
                onClick={() => {
                  lastFetchedKeyRef.current = '';
                  dispatch(fetchBooks(buildBookQueryParams(filters, currentPage)));
                }}
                className="inline-flex items-center gap-2 bg-black text-white px-4 py-2 rounded-lg text-xs font-bold hover:bg-gray-800"
              >
                <RefreshCw size={14} />
                <span>Retry</span>
              </button>
            </div>
          ) : books.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-200 p-12 text-center space-y-4 flex-1 flex flex-col items-center justify-center min-h-[480px]">
              <div className="text-4xl">📚</div>
              <h3 className="text-lg font-extrabold text-gray-900">No books match your criteria</h3>
              <p className="text-xs text-gray-500 max-w-sm mx-auto">
                Try adjusting your search keywords, category selection, or clearing price filters.
              </p>
              <button
                onClick={handleReset}
                className="inline-flex items-center gap-2 bg-black text-white px-4 py-2 rounded-lg text-xs font-bold hover:bg-gray-800"
              >
                <RotateCcw size={14} />
                <span>Reset All Filters</span>
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-3 gap-4 sm:gap-6 min-h-[520px] content-start">
                {books.map((book) => (
                  <BookCard key={book._id} book={book} />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-gray-200">
                  <span className="text-xs font-bold text-gray-600">
                    Page {currentPage} of {totalPages}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={currentPage <= 1}
                      onClick={() => dispatch(setPage(currentPage - 1))}
                      className="px-3 py-1.5 rounded-lg bg-white border border-gray-300 text-xs font-bold text-gray-800 disabled:opacity-40 hover:bg-gray-50"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={currentPage >= totalPages}
                      onClick={() => dispatch(setPage(currentPage + 1))}
                      className="px-3 py-1.5 rounded-lg bg-white border border-gray-300 text-xs font-bold text-gray-800 disabled:opacity-40 hover:bg-gray-50"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Semantic SEO & Information Section for Crawlers & Readers */}
      <section className="mt-12 bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <h2 className="text-xl font-extrabold text-gray-900 font-display">
            Buy Digital eBooks Online in India – redkitindia
          </h2>
          <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
            Explore India's largest curated library of instant download digital eBooks. Whether you are passionate about timeless Fiction, modern Software Development, personal mastery with Self-Help, or deep-dive Biographies, redkitindia provides high-resolution PDF and EPUB formats ready for your smartphone, tablet, e-reader, or laptop.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs text-gray-600">
          <div className="p-4 bg-slate-50 rounded-xl space-y-1.5 border border-gray-100">
            <h3 className="font-extrabold text-gray-900">⚡ Instant Digital Download</h3>
            <p>Receive immediate download links upon checkout completion. Zero waiting time.</p>
          </div>
          <div className="p-4 bg-slate-50 rounded-xl space-y-1.5 border border-gray-100">
            <h3 className="font-extrabold text-gray-900">📱 Universal Compatibility</h3>
            <p>Download DRM-free PDF &amp; EPUB eBooks compatible with iOS, Android, Kindle &amp; PC.</p>
          </div>
          <div className="p-4 bg-slate-50 rounded-xl space-y-1.5 border border-gray-100">
            <h3 className="font-extrabold text-gray-900">🔒 Razorpay Secure Payments</h3>
            <p>Support for UPI, Debit/Credit cards, NetBanking, and mobile wallets with 256-bit encryption.</p>
          </div>
          <div className="p-4 bg-slate-50 rounded-xl space-y-1.5 border border-gray-100">
            <h3 className="font-extrabold text-gray-900">🛡️ 24-Hour Refund Guarantee</h3>
            <p>Read risk-free with our prompt 24-hour refund protection on every digital purchase.</p>
          </div>
        </div>

        <div className="pt-2 border-t border-gray-100 flex flex-wrap gap-2 text-xs text-gray-500">
          <span className="font-bold text-gray-700">Popular Categories:</span>
          {['Fiction', 'Self-Help', 'Technology', 'History', 'Science', 'Biography', 'Non-Fiction'].map((cat) => (
            <button
              key={cat}
              onClick={() => handleCategoryChange(cat)}
              className="hover:text-black underline underline-offset-2"
            >
              {cat} eBooks
            </button>
          ))}
        </div>
      </section>
    </div>
    </>
  );
};

export default Books;
