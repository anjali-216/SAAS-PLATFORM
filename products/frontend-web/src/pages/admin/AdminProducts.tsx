import React, { useEffect, useState } from 'react';
import { Package, ToggleLeft, ToggleRight, Trash2, Search, RefreshCw } from 'lucide-react';
import { productsApi } from '../../api';
import { PageLoader } from '../../components/Loader';
import toast from 'react-hot-toast';

export default function AdminProducts() {
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading]   = useState(true);
  const [search, setSearch]     = useState('');
  const [filter, setFilter]     = useState<'all' | 'active' | 'inactive'>('all');

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const { data } = await productsApi.getAll({ limit: 200 });
      setProducts(data.data?.products || []);
    } catch {
      toast.error('Failed to load products');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchProducts(); }, []);

  const toggleActive = async (product: any) => {
    try {
      await productsApi.update(product.id, { isActive: !product.is_active });
      toast.success(product.is_active ? 'Listing deactivated' : 'Listing reactivated');
      fetchProducts();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update listing');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Permanently remove this listing from the platform?')) return;
    try {
      await productsApi.delete(id);
      toast.success('Listing removed');
      fetchProducts();
    } catch {
      toast.error('Failed to remove listing');
    }
  };

  const filtered = products.filter(p => {
    const matchesSearch = !search || p.name.toLowerCase().includes(search.toLowerCase()) || String(p.seller_id).includes(search);
    const matchesFilter = filter === 'all' || (filter === 'active' ? p.is_active : !p.is_active);
    return matchesSearch && matchesFilter;
  });

  const counts = {
    all:      products.length,
    active:   products.filter(p => p.is_active).length,
    inactive: products.filter(p => !p.is_active).length,
  };

  return (
    <div className="p-6 sm:p-8">
      {/* Header */}
      <div className="flex items-start justify-between mb-6 flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Product Moderation</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Review all marketplace listings. Deactivate or remove content that violates platform policies.
          </p>
        </div>
        <button onClick={fetchProducts} className="btn-secondary text-sm flex items-center gap-1.5">
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-5">
        <div className="relative flex-1 min-w-52">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            className="input pl-9"
            placeholder="Search by name or seller ID…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <div className="flex gap-1 bg-gray-100 p-1 rounded-lg">
          {(['all', 'active', 'inactive'] as const).map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize transition-all ${
                filter === f ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {f} ({counts[f]})
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <PageLoader />
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Product</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Seller</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Price</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Stock</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.map((p: any) => (
                  <tr key={p.id} className={`hover:bg-gray-50 transition-colors ${!p.is_active ? 'opacity-55' : ''}`}>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 bg-gray-100 rounded-lg overflow-hidden flex-shrink-0">
                          {p.primary_image
                            ? <img src={p.primary_image} alt="" className="w-full h-full object-cover" />
                            : <Package className="w-4 h-4 m-2.5 text-gray-300" />}
                        </div>
                        <div>
                          <p className="font-medium text-gray-900 line-clamp-1 max-w-[180px]">{p.name}</p>
                          <p className="text-[11px] text-gray-400">{p.category_name || '—'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-gray-500">#{p.seller_id}</td>
                    <td className="px-4 py-3 font-medium text-gray-700">₹{Number(p.price).toLocaleString('en-IN')}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-semibold ${p.stock_quantity === 0 ? 'text-red-500' : 'text-green-600'}`}>
                        {p.stock_quantity}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center text-xs font-semibold px-2 py-0.5 rounded-full ${
                        p.is_active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                      }`}>
                        {p.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <button
                          onClick={() => toggleActive(p)}
                          title={p.is_active ? 'Deactivate' : 'Reactivate'}
                          className={`transition-colors ${
                            p.is_active
                              ? 'text-orange-400 hover:text-orange-600'
                              : 'text-green-500 hover:text-green-700'
                          }`}
                        >
                          {p.is_active
                            ? <ToggleRight className="w-5 h-5" />
                            : <ToggleLeft className="w-5 h-5" />}
                        </button>
                        <button
                          onClick={() => handleDelete(p.id)}
                          title="Remove listing"
                          className="text-gray-400 hover:text-red-600 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-5 py-14 text-center">
                      <Package className="w-10 h-10 mx-auto text-gray-200 mb-3" />
                      <p className="text-sm text-gray-400">
                        {search ? 'No listings match your search.' : 'No listings on the platform yet.'}
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
