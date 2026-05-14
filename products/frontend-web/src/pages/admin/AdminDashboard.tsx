import React, { useEffect, useState } from 'react';
import { Package, Tag, ShieldAlert, ClipboardList, ToggleLeft, ToggleRight, Trash2, ChevronDown, ChevronUp } from 'lucide-react';
import { productsApi, categoriesApi, ordersApi } from '../../api';
import { PageLoader, Spinner } from '../../components/Loader';
import StatusBadge from '../../components/StatusBadge';
import toast from 'react-hot-toast';

type Tab = 'moderation' | 'orders' | 'categories';

export default function AdminDashboard() {
  const [tab, setTab] = useState<Tab>('moderation');

  const [products, setProducts] = useState<any[]>([]);
  const [loadingProds, setLoadingProds] = useState(true);

  const [orders, setOrders] = useState<any[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [ordersMeta, setOrdersMeta] = useState({ total: 0, page: 1, totalPages: 1 });
  const [expandedOrder, setExpandedOrder] = useState<number | null>(null);
  const [updatingOrder, setUpdatingOrder] = useState<number | null>(null);

  const [categories, setCategories] = useState<any[]>([]);
  const [loadingCats, setLoadingCats] = useState(false);
  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [savingCat, setSavingCat] = useState(false);
  const [categoryForm, setCategoryForm] = useState({ name: '', description: '' });

  const fetchProducts = async () => {
    setLoadingProds(true);
    try {
      // Admin sees ALL products (active + inactive) for moderation — use a high limit
      const { data } = await productsApi.getAll({ limit: 100 });
      setProducts(data.data?.products || []);
    } catch {}
    finally { setLoadingProds(false); }
  };

  const fetchOrders = async (page = 1) => {
    setLoadingOrders(true);
    try {
      const { data } = await ordersApi.adminGetAll({ page, limit: 20 });
      setOrders(data.data?.orders || []);
      setOrdersMeta({
        total: data.meta?.total || 0,
        page: data.meta?.page || 1,
        totalPages: data.meta?.totalPages || 1,
      });
    } catch {}
    finally { setLoadingOrders(false); }
  };

  const fetchCategories = async () => {
    setLoadingCats(true);
    try {
      const { data } = await categoriesApi.getAll();
      setCategories(data.data?.categories || []);
    } catch {}
    finally { setLoadingCats(false); }
  };

  useEffect(() => { fetchProducts(); }, []);

  useEffect(() => {
    if (tab === 'orders' && orders.length === 0) fetchOrders();
    if (tab === 'categories' && categories.length === 0) fetchCategories();
  }, [tab]);

  const toggleActive = async (product: any) => {
    try {
      await productsApi.update(product.id, { isActive: !product.is_active });
      toast.success(product.is_active ? 'Listing deactivated' : 'Listing reactivated');
      fetchProducts();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update listing');
    }
  };

  const handleDeleteProduct = async (id: number) => {
    if (!confirm('Permanently remove this listing from the platform?')) return;
    try {
      await productsApi.delete(id);
      toast.success('Listing removed');
      fetchProducts();
    } catch {
      toast.error('Failed to remove listing');
    }
  };

  const handleUpdateOrderStatus = async (orderId: number, status: string) => {
    setUpdatingOrder(orderId);
    try {
      await ordersApi.updateStatus(orderId, status);
      toast.success('Order status updated');
      fetchOrders(ordersMeta.page);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update order');
    } finally {
      setUpdatingOrder(null);
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCat(true);
    try {
      await categoriesApi.create(categoryForm);
      toast.success('Category created');
      setShowCategoryForm(false);
      setCategoryForm({ name: '', description: '' });
      fetchCategories();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to create category');
    } finally {
      setSavingCat(false);
    }
  };

  const ORDER_STATUSES = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'];

  const stats = [
    { label: 'Total Listings', value: products.length, color: 'blue' },
    { label: 'Active', value: products.filter(p => p.is_active).length, color: 'green' },
    { label: 'Inactive', value: products.filter(p => !p.is_active).length, color: 'red' },
    { label: 'Categories', value: categories.length || '—', color: 'purple' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
        <p className="text-sm text-gray-500 mt-0.5">Platform management — moderation, orders, categories</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {stats.map(({ label, value, color }) => (
          <div key={label} className="card p-4">
            <p className="text-2xl font-bold text-gray-900">{value}</p>
            <p className="text-xs text-gray-500 mt-0.5">{label}</p>
            <div className={`mt-2 h-1 rounded-full bg-${color}-200`} />
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200 mb-6 gap-1">
        {([
          { key: 'moderation', label: 'Product Moderation', icon: ShieldAlert },
          { key: 'orders', label: 'Order Monitoring', icon: ClipboardList },
          { key: 'categories', label: 'Categories', icon: Tag },
        ] as const).map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${tab === key ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
          >
            <Icon className="w-4 h-4" /> {label}
          </button>
        ))}
      </div>

      {/* Product Moderation */}
      {tab === 'moderation' && (
        loadingProds ? <PageLoader /> : (
          <div className="card overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100 bg-gray-50">
              <p className="text-sm text-gray-500">Review all marketplace listings. Deactivate or remove content that violates platform policies.</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b">
                    <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Product</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Seller ID</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Price</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Stock</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Status</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {products.map((p: any) => (
                    <tr key={p.id} className={`hover:bg-gray-50 ${!p.is_active ? 'opacity-50' : ''}`}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 bg-gray-100 rounded-lg overflow-hidden flex-shrink-0">
                            {p.primary_image
                              ? <img src={p.primary_image} alt="" className="w-full h-full object-cover" />
                              : <Package className="w-4 h-4 m-auto text-gray-300 mt-2.5" />}
                          </div>
                          <p className="font-medium text-gray-900 line-clamp-1 max-w-[200px]">{p.name}</p>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-gray-500 text-xs font-mono">#{p.seller_id}</td>
                      <td className="px-4 py-3 text-gray-700">₹{Number(p.price).toLocaleString('en-IN')}</td>
                      <td className="px-4 py-3">
                        <span className={`text-xs font-medium ${p.stock_quantity === 0 ? 'text-red-500' : 'text-green-600'}`}>
                          {p.stock_quantity}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${p.is_active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                          {p.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => toggleActive(p)}
                            title={p.is_active ? 'Deactivate listing' : 'Reactivate listing'}
                            className={`${p.is_active ? 'text-orange-500 hover:text-orange-700' : 'text-green-500 hover:text-green-700'}`}
                          >
                            {p.is_active ? <ToggleRight className="w-5 h-5" /> : <ToggleLeft className="w-5 h-5" />}
                          </button>
                          <button onClick={() => handleDeleteProduct(p.id)} className="text-red-500 hover:text-red-700" title="Remove listing">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {products.length === 0 && (
                    <tr><td colSpan={6} className="px-4 py-12 text-center text-gray-400 text-sm">No listings on the platform yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}

      {/* Order Monitoring */}
      {tab === 'orders' && (
        loadingOrders ? <PageLoader /> : (
          <div className="space-y-3">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-gray-500">{ordersMeta.total} total orders on the platform</p>
              <div className="flex gap-2">
                {ordersMeta.page > 1 && (
                  <button onClick={() => fetchOrders(ordersMeta.page - 1)} className="btn-secondary text-xs">← Prev</button>
                )}
                {ordersMeta.page < ordersMeta.totalPages && (
                  <button onClick={() => fetchOrders(ordersMeta.page + 1)} className="btn-secondary text-xs">Next →</button>
                )}
              </div>
            </div>
            {orders.length === 0 && (
              <div className="card p-12 text-center text-gray-400 text-sm">No orders yet.</div>
            )}
            {orders.map((order: any) => (
              <div key={order.id} className="card overflow-hidden">
                <div
                  className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-gray-50"
                  onClick={() => setExpandedOrder(expandedOrder === order.id ? null : order.id)}
                >
                  <div className="flex items-center gap-4">
                    <span className="font-mono text-sm font-medium text-gray-900">{order.order_number}</span>
                    <span className="text-xs text-gray-500">User #{order.user_id}</span>
                    <StatusBadge status={order.status} />
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-sm font-semibold text-gray-900">₹{Number(order.total).toLocaleString('en-IN')}</span>
                    <span className="text-xs text-gray-400">{new Date(order.created_at).toLocaleDateString('en-IN')}</span>
                    {expandedOrder === order.id ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                  </div>
                </div>
                {expandedOrder === order.id && (
                  <div className="border-t border-gray-100 px-4 py-3 bg-gray-50">
                    <div className="flex items-center gap-3 mb-3">
                      <label className="text-xs font-medium text-gray-600">Update status:</label>
                      <select
                        defaultValue={order.status}
                        onChange={e => handleUpdateOrderStatus(order.id, e.target.value)}
                        disabled={updatingOrder === order.id}
                        className="input text-xs py-1 w-40"
                      >
                        {ORDER_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                      {updatingOrder === order.id && <Spinner size="sm" />}
                    </div>
                    <div className="space-y-1.5">
                      {(order.items || []).map((item: any, i: number) => (
                        <div key={i} className="flex items-center justify-between text-xs text-gray-600">
                          <span>{item.product_name} × {item.quantity}</span>
                          <span>₹{Number(item.price * item.quantity).toLocaleString('en-IN')}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      )}

      {/* Categories */}
      {tab === 'categories' && (
        loadingCats ? <PageLoader /> : (
          <div>
            <div className="flex justify-end mb-4">
              <button onClick={() => setShowCategoryForm(true)} className="btn-primary text-sm flex items-center gap-1.5">
                <Tag className="w-4 h-4" /> Add Category
              </button>
            </div>

            {showCategoryForm && (
              <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-xl p-6 w-full max-w-md">
                  <h2 className="text-lg font-bold mb-4">Add Category</h2>
                  <form onSubmit={handleSaveCategory} className="space-y-3">
                    <div>
                      <label className="text-sm font-medium text-gray-700 mb-1 block">Name *</label>
                      <input className="input" value={categoryForm.name} onChange={e => setCategoryForm({ ...categoryForm, name: e.target.value })} required />
                    </div>
                    <div>
                      <label className="text-sm font-medium text-gray-700 mb-1 block">Description</label>
                      <textarea className="input" rows={2} value={categoryForm.description} onChange={e => setCategoryForm({ ...categoryForm, description: e.target.value })} />
                    </div>
                    <div className="flex gap-3 pt-2">
                      <button type="submit" className="btn-primary flex-1" disabled={savingCat}>{savingCat ? <Spinner size="sm" /> : 'Create'}</button>
                      <button type="button" className="btn-secondary flex-1" onClick={() => setShowCategoryForm(false)}>Cancel</button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            <div className="card overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b">
                    <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Name</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Slug</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {categories.map((c: any) => (
                    <tr key={c.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium text-gray-900">{c.name}</td>
                      <td className="px-4 py-3 text-gray-500 text-xs font-mono">{c.slug}</td>
                      <td className="px-4 py-3 text-gray-500 text-xs">{c.description || '—'}</td>
                    </tr>
                  ))}
                  {categories.length === 0 && (
                    <tr><td colSpan={3} className="px-4 py-12 text-center text-gray-400 text-sm">No categories yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}
    </div>
  );
}
