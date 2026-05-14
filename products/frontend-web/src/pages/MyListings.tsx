import React, { useEffect, useState } from 'react';
import { Package, PlusCircle, Pencil, Trash2 } from 'lucide-react';
import { productsApi, categoriesApi } from '../api';
import { useAuthStore } from '../store/authStore';
import { PageLoader, Spinner } from '../components/Loader';
import toast from 'react-hot-toast';

export default function MyListings() {
  const { user } = useAuthStore() as any;
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingProduct, setEditingProduct] = useState<any>(null);
  const [form, setForm] = useState({
    name: '', description: '', price: '', categoryId: '', sku: '', quantity: '1', images: '',
  });

  const fetchListings = async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      // showAll: true bypasses is_active filter so seller sees their own inactive listings too
      const { data } = await productsApi.getAll({ sellerId: user.id, showAll: true, limit: 100 });
      setProducts(data.data?.products || []);
    } catch {}
    finally { setLoading(false); }
  };

  useEffect(() => {
    fetchListings();
    categoriesApi.getAll().then(({ data }) => setCategories(data.data?.categories || [])).catch(() => {});
  }, [user?.id]);

  const openCreate = () => {
    setEditingProduct(null);
    setForm({ name: '', description: '', price: '', categoryId: '', sku: '', quantity: '1', images: '' });
    setShowForm(true);
  };

  const openEdit = (p: any) => {
    setEditingProduct(p);
    setForm({
      name: p.name,
      description: p.description || '',
      price: p.price,
      categoryId: p.category_id || '',
      sku: p.sku || '',
      quantity: p.stock_quantity ?? '1',
      images: '',
    });
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        description: form.description,
        price: parseFloat(form.price),
        categoryId: form.categoryId ? parseInt(form.categoryId) : undefined,
        sku: form.sku || undefined,
        quantity: parseInt(form.quantity) || 1,
        images: form.images ? form.images.split(',').map(s => s.trim()).filter(Boolean) : [],
      };
      if (editingProduct) {
        await productsApi.update(editingProduct.id, payload);
        toast.success('Listing updated');
      } else {
        await productsApi.create(payload);
        toast.success('Listing created');
      }
      setShowForm(false);
      setEditingProduct(null);
      fetchListings();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to save listing');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this listing?')) return;
    try {
      await productsApi.delete(id);
      toast.success('Listing deleted');
      fetchListings();
    } catch {
      toast.error('Failed to delete listing');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">My Listings</h1>
          <p className="text-sm text-gray-500 mt-0.5">Products you are selling on the marketplace</p>
        </div>
        <button onClick={openCreate} className="btn-primary text-sm flex items-center gap-1.5">
          <PlusCircle className="w-4 h-4" /> New Listing
        </button>
      </div>

      {/* Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-bold mb-4">{editingProduct ? 'Edit Listing' : 'New Listing'}</h2>
            <form onSubmit={handleSave} className="space-y-3">
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1 block">Title *</label>
                <input className="input" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1 block">Description</label>
                <textarea className="input" rows={3} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1 block">Price (₹) *</label>
                  <input type="number" min="0" step="0.01" className="input" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} required />
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1 block">Quantity *</label>
                  <input type="number" min="1" className="input" value={form.quantity} onChange={e => setForm({ ...form, quantity: e.target.value })} required />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1 block">Category</label>
                  <select className="input" value={form.categoryId} onChange={e => setForm({ ...form, categoryId: e.target.value })}>
                    <option value="">None</option>
                    {categories.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1 block">SKU</label>
                  <input className="input" value={form.sku} onChange={e => setForm({ ...form, sku: e.target.value })} />
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1 block">Image URLs (comma-separated)</label>
                <input className="input" placeholder="https://..." value={form.images} onChange={e => setForm({ ...form, images: e.target.value })} />
              </div>
              <div className="flex gap-3 pt-2">
                <button type="submit" className="btn-primary flex-1" disabled={saving}>
                  {saving ? <Spinner size="sm" /> : editingProduct ? 'Update' : 'List for Sale'}
                </button>
                <button type="button" className="btn-secondary flex-1" onClick={() => setShowForm(false)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Listings */}
      {loading ? <PageLoader /> : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b">
                  <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Product</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Price</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Stock</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Status</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Category</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {products.map((p: any) => (
                  <tr key={p.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gray-100 rounded-lg overflow-hidden flex-shrink-0">
                          {p.primary_image
                            ? <img src={p.primary_image} alt="" className="w-full h-full object-cover" />
                            : <Package className="w-5 h-5 m-auto text-gray-300 mt-2.5" />}
                        </div>
                        <p className="font-medium text-gray-900 line-clamp-1">{p.name}</p>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-700">₹{Number(p.price).toLocaleString('en-IN')}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-medium ${p.stock_quantity === 0 ? 'text-red-600' : 'text-green-600'}`}>
                        {p.stock_quantity}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${p.is_active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'}`}>
                        {p.is_active ? 'Live' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-500 text-xs">{p.category_name || '—'}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button onClick={() => openEdit(p)} className="text-blue-600 hover:text-blue-800" title="Edit">
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleDelete(p.id)} className="text-red-500 hover:text-red-700" title="Delete">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {products.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-16 text-center">
                      <Package className="w-10 h-10 mx-auto text-gray-300 mb-3" />
                      <p className="text-gray-400 text-sm">No listings yet.</p>
                      <button onClick={openCreate} className="mt-3 text-blue-600 text-sm hover:underline">
                        Create your first listing →
                      </button>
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
