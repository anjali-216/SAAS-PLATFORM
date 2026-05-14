import React, { useEffect, useState, useCallback } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { productsApi, categoriesApi } from '../api';
import ProductCard from '../components/ProductCard';
import { ProductCardSkeleton } from '../components/Loader';

export default function Marketplace() {
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({
    search: '',
    categoryId: '',
    minPrice: '',
    maxPrice: '',
    sortBy: 'newest',
    isFeatured: '',
  });

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params: any = { page, limit: 24 };
      if (filters.search) params.search = filters.search;
      if (filters.categoryId) params.categoryId = filters.categoryId;
      if (filters.minPrice) params.minPrice = filters.minPrice;
      if (filters.maxPrice) params.maxPrice = filters.maxPrice;
      if (filters.sortBy) params.sortBy = filters.sortBy;
      if (filters.isFeatured) params.isFeatured = true;

      const { data } = await productsApi.getAll(params);
      setProducts(data.data?.products || []);
      setTotal(data.meta?.total || 0);
      setTotalPages(data.meta?.totalPages || 1);
    } catch {}
    finally { setLoading(false); }
  }, [filters, page]);

  useEffect(() => { fetchProducts(); }, [fetchProducts]);
  useEffect(() => {
    categoriesApi.getAll().then(({ data }) => setCategories(data.data?.categories || [])).catch(() => {});
  }, []);

  const clearFilters = () => {
    setFilters({ search: '', categoryId: '', minPrice: '', maxPrice: '', sortBy: 'newest', isFeatured: '' });
    setPage(1);
  };

  const hasFilters = filters.search || filters.categoryId || filters.minPrice || filters.maxPrice || filters.isFeatured;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Marketplace</h1>
        <p className="text-sm text-gray-500 mt-1">{total} products available</p>
      </div>

      {/* Search + Controls */}
      <div className="flex gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            className="input pl-9"
            placeholder="Search products..."
            value={filters.search}
            onChange={(e) => { setFilters({ ...filters, search: e.target.value }); setPage(1); }}
          />
        </div>
        <select
          className="input w-40"
          value={filters.sortBy}
          onChange={(e) => { setFilters({ ...filters, sortBy: e.target.value }); setPage(1); }}
        >
          <option value="newest">Newest</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
        </select>
        <button
          className="btn-secondary flex items-center gap-2"
          onClick={() => setShowFilters(!showFilters)}
        >
          <SlidersHorizontal className="w-4 h-4" /> Filters
        </button>
      </div>

      {/* Filter Panel */}
      {showFilters && (
        <div className="card p-4 mb-6 grid grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Category</label>
            <select className="input text-sm" value={filters.categoryId} onChange={(e) => { setFilters({ ...filters, categoryId: e.target.value }); setPage(1); }}>
              <option value="">All Categories</option>
              {categories.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Min Price (₹)</label>
            <input type="number" className="input text-sm" placeholder="0" value={filters.minPrice} onChange={(e) => { setFilters({ ...filters, minPrice: e.target.value }); setPage(1); }} />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Max Price (₹)</label>
            <input type="number" className="input text-sm" placeholder="Any" value={filters.maxPrice} onChange={(e) => { setFilters({ ...filters, maxPrice: e.target.value }); setPage(1); }} />
          </div>
          <div className="flex items-end">
            <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
              <input type="checkbox" className="rounded" checked={!!filters.isFeatured} onChange={(e) => { setFilters({ ...filters, isFeatured: e.target.checked ? 'true' : '' }); setPage(1); }} />
              Featured only
            </label>
          </div>
          {hasFilters && (
            <div className="col-span-full">
              <button onClick={clearFilters} className="text-sm text-red-600 flex items-center gap-1 hover:underline">
                <X className="w-3 h-3" /> Clear all filters
              </button>
            </div>
          )}
        </div>
      )}

      {/* Products Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
        {loading
          ? Array.from({ length: 24 }).map((_, i) => <ProductCardSkeleton key={i} />)
          : products.length > 0
            ? products.map((p) => <ProductCard key={p.id} product={p} />)
            : (
              <div className="col-span-full text-center py-20 text-gray-400">
                <Search className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p className="text-base font-medium">No products found</p>
                {hasFilters && <button onClick={clearFilters} className="text-blue-600 text-sm mt-2 hover:underline">Clear filters</button>}
              </div>
            )
        }
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex justify-center items-center gap-2 mt-10">
          <button className="btn-secondary px-3 py-1.5 text-sm disabled:opacity-40" disabled={page === 1} onClick={() => setPage(page - 1)}>Prev</button>
          <span className="text-sm text-gray-600">Page {page} of {totalPages}</span>
          <button className="btn-secondary px-3 py-1.5 text-sm disabled:opacity-40" disabled={page === totalPages} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
    </div>
  );
}
