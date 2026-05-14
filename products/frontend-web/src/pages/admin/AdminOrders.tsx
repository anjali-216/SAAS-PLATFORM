import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, RefreshCw } from 'lucide-react';
import { ordersApi } from '../../api';
import { PageLoader, Spinner } from '../../components/Loader';
import StatusBadge, { PaymentBadge } from '../../components/StatusBadge';
import toast from 'react-hot-toast';

const ALL_STATUSES = [
  'PENDING_APPROVAL', 'APPROVED', 'REJECTED',
  'SHIPPED', 'DELIVERED', 'CANCELLED',
];

export default function AdminOrders() {
  const [orders, setOrders]           = useState<any[]>([]);
  const [loading, setLoading]         = useState(true);
  const [meta, setMeta]               = useState({ total: 0, page: 1, totalPages: 1 });
  const [expanded, setExpanded]       = useState<number | null>(null);
  const [updating, setUpdating]       = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState('');

  const fetchOrders = async (page = 1) => {
    setLoading(true);
    try {
      const params: any = { page, limit: 20 };
      const { data } = await ordersApi.adminGetAll(params);
      setOrders(data.data?.orders || []);
      setMeta({
        total:      data.meta?.total      || 0,
        page:       data.meta?.page       || 1,
        totalPages: data.meta?.totalPages || 1,
      });
    } catch {
      toast.error('Failed to load orders');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchOrders(); }, []);

  const handleUpdateStatus = async (orderId: number, status: string) => {
    setUpdating(orderId);
    try {
      await ordersApi.updateStatus(orderId, status);
      toast.success('Order status updated');
      fetchOrders(meta.page);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update order');
    } finally {
      setUpdating(null);
    }
  };

  const displayed = statusFilter
    ? orders.filter(o => o.status === statusFilter)
    : orders;

  return (
    <div className="p-6 sm:p-8">
      {/* Header */}
      <div className="flex items-start justify-between mb-6 flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Order Monitoring</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {meta.total} orders across the platform. Force-update status if needed.
          </p>
        </div>
        <button onClick={() => fetchOrders(meta.page)} className="btn-secondary text-sm flex items-center gap-1.5">
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      {/* Filter bar */}
      <div className="flex flex-wrap gap-2 mb-5">
        <button
          onClick={() => setStatusFilter('')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
            statusFilter === '' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'
          }`}
        >
          All ({orders.length})
        </button>
        {ALL_STATUSES.map(s => {
          const count = orders.filter(o => o.status === s).length;
          if (count === 0) return null;
          return (
            <button
              key={s}
              onClick={() => setStatusFilter(statusFilter === s ? '' : s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                statusFilter === s ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'
              }`}
            >
              {s.replace('_', ' ')} ({count})
            </button>
          );
        })}
      </div>

      {loading ? (
        <PageLoader />
      ) : (
        <>
          <div className="space-y-2">
            {displayed.length === 0 && (
              <div className="bg-white rounded-xl border border-gray-200 p-12 text-center text-sm text-gray-400">
                No orders match this filter.
              </div>
            )}
            {displayed.map((order: any) => (
              <div key={order.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                {/* Row */}
                <button
                  className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-gray-50 transition-colors text-left"
                  onClick={() => setExpanded(expanded === order.id ? null : order.id)}
                >
                  <div className="flex items-center gap-4 flex-wrap">
                    <span className="font-mono text-sm font-semibold text-gray-900">{order.order_number}</span>
                    <span className="text-xs text-gray-400 hidden sm:block">
                      Buyer #{order.user_id} · Seller #{order.seller_id}
                    </span>
                    <StatusBadge status={order.status} />
                    {order.payment_status && <PaymentBadge status={order.payment_status} />}
                  </div>
                  <div className="flex items-center gap-4 flex-shrink-0">
                    <span className="text-sm font-bold text-gray-900 hidden sm:block">
                      ₹{Number(order.total).toLocaleString('en-IN')}
                    </span>
                    <span className="text-xs text-gray-400 hidden sm:block">
                      {new Date(order.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </span>
                    {expanded === order.id
                      ? <ChevronUp className="w-4 h-4 text-gray-400" />
                      : <ChevronDown className="w-4 h-4 text-gray-400" />}
                  </div>
                </button>

                {/* Expanded detail */}
                {expanded === order.id && (
                  <div className="border-t border-gray-100 bg-gray-50 px-5 py-4 space-y-4">
                    {/* Items */}
                    <div>
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Items</p>
                      <div className="space-y-1.5">
                        {(order.items || []).map((item: any, i: number) => (
                          <div key={i} className="flex items-center justify-between text-sm text-gray-600">
                            <span>{item.product_name} × {item.quantity}</span>
                            <span className="font-medium">₹{Number(item.price * item.quantity).toLocaleString('en-IN')}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Status history */}
                    {order.status_history?.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Timeline</p>
                        <div className="space-y-1">
                          {order.status_history.map((h: any, i: number) => (
                            <div key={i} className="flex gap-2 text-xs text-gray-500">
                              <span className="font-mono text-gray-400 flex-shrink-0">
                                {new Date(h.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                              </span>
                              <span>{h.note}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Admin override */}
                    <div className="flex items-center gap-3 pt-1 border-t border-gray-200">
                      <label className="text-xs font-semibold text-gray-600 flex-shrink-0">Override status:</label>
                      <select
                        defaultValue={order.status}
                        onChange={e => handleUpdateStatus(order.id, e.target.value)}
                        disabled={updating === order.id}
                        className="input py-1.5 text-xs w-48"
                      >
                        {ALL_STATUSES.map(s => (
                          <option key={s} value={s}>{s.replace('_', ' ')}</option>
                        ))}
                      </select>
                      {updating === order.id && <Spinner size="sm" />}
                      <span className="text-[11px] text-gray-400">Admin override — bypasses normal flow</span>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Pagination */}
          {meta.totalPages > 1 && (
            <div className="flex justify-center items-center gap-3 mt-6">
              <button
                className="btn-secondary text-sm disabled:opacity-40"
                disabled={meta.page === 1}
                onClick={() => fetchOrders(meta.page - 1)}
              >
                ← Prev
              </button>
              <span className="text-sm text-gray-500">Page {meta.page} of {meta.totalPages}</span>
              <button
                className="btn-secondary text-sm disabled:opacity-40"
                disabled={meta.page === meta.totalPages}
                onClick={() => fetchOrders(meta.page + 1)}
              >
                Next →
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
