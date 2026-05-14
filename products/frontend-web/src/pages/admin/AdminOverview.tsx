import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, ClipboardList, Tag, TrendingUp, AlertCircle, ChevronRight } from 'lucide-react';
import { productsApi, ordersApi, categoriesApi } from '../../api';
import { PageLoader } from '../../components/Loader';
import StatusBadge from '../../components/StatusBadge';

export default function AdminOverview() {
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState<any[]>([]);
  const [orders, setOrders]     = useState<any[]>([]);
  const [orderTotal, setOrderTotal] = useState(0);
  const [categories, setCategories] = useState<any[]>([]);

  useEffect(() => {
    Promise.all([
      productsApi.getAll({ limit: 100 }).then(r => setProducts(r.data.data?.products || [])),
      ordersApi.adminGetAll({ page: 1, limit: 5 }).then(r => {
        setOrders(r.data.data?.orders || []);
        setOrderTotal(r.data.meta?.total || 0);
      }),
      categoriesApi.getAll().then(r => setCategories(r.data.data?.categories || [])),
    ])
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-8"><PageLoader /></div>;

  const activeProducts   = products.filter(p => p.is_active).length;
  const inactiveProducts = products.filter(p => !p.is_active).length;
  const pendingOrders    = orders.filter(o => o.status === 'PENDING_APPROVAL').length;

  const statCards = [
    {
      label: 'Total Listings',
      value: products.length,
      sub: `${activeProducts} active · ${inactiveProducts} inactive`,
      icon: Package,
      iconBg: 'bg-blue-100',
      iconColor: 'text-blue-600',
      href: '/admin/products',
    },
    {
      label: 'Total Orders',
      value: orderTotal,
      sub: pendingOrders > 0 ? `${pendingOrders} pending approval` : 'All caught up',
      icon: ClipboardList,
      iconBg: pendingOrders > 0 ? 'bg-amber-100' : 'bg-green-100',
      iconColor: pendingOrders > 0 ? 'text-amber-600' : 'text-green-600',
      href: '/admin/orders',
    },
    {
      label: 'Categories',
      value: categories.length,
      sub: 'Product taxonomy',
      icon: Tag,
      iconBg: 'bg-purple-100',
      iconColor: 'text-purple-600',
      href: '/admin/categories',
    },
    {
      label: 'Revenue (Est.)',
      value: '₹' + orders
        .filter(o => o.payment_status === 'captured')
        .reduce((s: number, o: any) => s + Number(o.total), 0)
        .toLocaleString('en-IN'),
      sub: 'From captured orders',
      icon: TrendingUp,
      iconBg: 'bg-emerald-100',
      iconColor: 'text-emerald-600',
      href: '/admin/orders',
    },
  ];

  const quickLinks = [
    { href: '/admin/products',   icon: Package,      label: 'Review Listings',       desc: 'Moderate, activate or remove seller products'   },
    { href: '/admin/orders',     icon: ClipboardList, label: 'Monitor Orders',        desc: 'Track order status across all buyers and sellers' },
    { href: '/admin/categories', icon: Tag,           label: 'Manage Categories',      desc: 'Add and organise product taxonomy'               },
  ];

  return (
    <div className="p-6 sm:p-8 max-w-5xl">
      {/* Page title */}
      <div className="mb-7">
        <h1 className="text-xl font-bold text-gray-900">Overview</h1>
        <p className="text-sm text-gray-500 mt-0.5">Platform health at a glance</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {statCards.map(({ label, value, sub, icon: Icon, iconBg, iconColor, href }) => (
          <Link key={label} to={href} className="bg-white rounded-xl border border-gray-200 p-4 hover:shadow-md transition-shadow group">
            <div className="flex items-start justify-between mb-3">
              <div className={`w-9 h-9 rounded-lg ${iconBg} flex items-center justify-center`}>
                <Icon className={`w-4.5 h-4.5 ${iconColor}`} />
              </div>
              <ChevronRight className="w-4 h-4 text-gray-300 group-hover:text-gray-500 transition-colors" />
            </div>
            <p className="text-2xl font-bold text-gray-900">{value}</p>
            <p className="text-xs font-medium text-gray-500 mt-0.5">{label}</p>
            <p className="text-[11px] text-gray-400 mt-1">{sub}</p>
          </Link>
        ))}
      </div>

      {/* Inactive listings alert */}
      {inactiveProducts > 0 && (
        <div className="mb-6 flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-800">
          <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <div>
            <strong>{inactiveProducts} inactive listing{inactiveProducts > 1 ? 's' : ''}</strong> — review them in{' '}
            <Link to="/admin/products" className="underline font-medium hover:text-amber-900">Product Moderation</Link>.
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Quick navigation */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-900">Quick Actions</h2>
          </div>
          <div className="divide-y divide-gray-50">
            {quickLinks.map(({ href, icon: Icon, label, desc }) => (
              <Link
                key={href}
                to={href}
                className="flex items-center gap-4 px-5 py-3.5 hover:bg-gray-50 transition-colors group"
              >
                <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0 group-hover:bg-blue-50">
                  <Icon className="w-4 h-4 text-gray-400 group-hover:text-blue-600" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-800">{label}</p>
                  <p className="text-xs text-gray-400">{desc}</p>
                </div>
                <ChevronRight className="w-4 h-4 text-gray-300 group-hover:text-gray-500" />
              </Link>
            ))}
          </div>
        </div>

        {/* Recent orders */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900">Recent Orders</h2>
            <Link to="/admin/orders" className="text-xs text-blue-600 hover:underline font-medium">View all</Link>
          </div>
          {orders.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-gray-400">No orders yet.</div>
          ) : (
            <div className="divide-y divide-gray-50">
              {orders.slice(0, 5).map((order: any) => (
                <div key={order.id} className="flex items-center justify-between px-5 py-3 text-sm">
                  <div>
                    <p className="font-mono text-xs font-medium text-gray-800">{order.order_number}</p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {new Date(order.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge status={order.status} />
                    <span className="text-xs font-semibold text-gray-700">
                      ₹{Number(order.total).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
