import React, { useEffect, useState } from 'react';
import { Package, CheckCircle, XCircle, Truck, Star, RefreshCw, ChevronDown, ChevronUp } from 'lucide-react';
import { ordersApi } from '../api';
import { PageLoader, Spinner } from '../components/Loader';
import StatusBadge, { PaymentBadge } from '../components/StatusBadge';
import toast from 'react-hot-toast';

const TABS = [
  { key: 'PENDING_APPROVAL', label: 'Awaiting Action' },
  { key: '',                 label: 'All Orders'      },
];

export default function SellerOrders() {
  const [orders, setOrders]           = useState<any[]>([]);
  const [loading, setLoading]         = useState(true);
  const [tab, setTab]                 = useState('PENDING_APPROVAL');
  const [actionId, setActionId]       = useState<number | null>(null);
  const [rejectOrderId, setRejectId]  = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectSubmitting, setRejectSubmitting] = useState(false);
  const [expanded, setExpanded]       = useState<Set<number>>(new Set());

  const load = async (statusFilter: string) => {
    setLoading(true);
    try {
      const params: any = { limit: 50 };
      if (statusFilter) params.status = statusFilter;
      const { data } = await ordersApi.sellerGetAll(params);
      setOrders(data.data?.orders || []);
    } catch {
      toast.error('Failed to load orders');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(tab); }, [tab]);

  const toggleExpand = (id: number) => {
    setExpanded(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const handleApprove = async (orderId: number) => {
    setActionId(orderId);
    try {
      await ordersApi.approve(orderId);
      toast.success('Order approved — payment captured, stock reserved');
      load(tab);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to approve order');
    } finally {
      setActionId(null);
    }
  };

  const openReject = (orderId: number) => {
    setRejectId(orderId);
    setRejectReason('');
  };

  const handleReject = async () => {
    if (!rejectOrderId) return;
    setRejectSubmitting(true);
    try {
      await ordersApi.reject(rejectOrderId, rejectReason || undefined);
      toast.success('Order rejected — payment authorization released');
      setRejectId(null);
      load(tab);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to reject order');
    } finally {
      setRejectSubmitting(false);
    }
  };

  const handleAdvance = async (orderId: number, status: string) => {
    setActionId(orderId);
    try {
      await ordersApi.advance(orderId, status);
      const labels: Record<string, string> = { SHIPPED: 'Marked as Shipped', DELIVERED: 'Marked as Delivered' };
      toast.success(labels[status] || 'Status updated');
      load(tab);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update status');
    } finally {
      setActionId(null);
    }
  };

  const pendingCount = orders.filter(o => o.status === 'PENDING_APPROVAL').length;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Order Requests</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            You decide whether to fulfill each order. Payment is only captured on approval.
          </p>
        </div>
        <button
          onClick={() => load(tab)}
          className="btn-secondary text-sm flex items-center gap-1.5"
        >
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-lg w-fit mb-6">
        {TABS.map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${
              tab === t.key
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {t.label}
            {t.key === 'PENDING_APPROVAL' && pendingCount > 0 && (
              <span className="ml-2 bg-amber-500 text-white text-xs px-1.5 py-0.5 rounded-full">
                {pendingCount}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* How it works banner (shown on pending tab) */}
      {tab === 'PENDING_APPROVAL' && !loading && (
        <div className="mb-5 p-3.5 bg-blue-50 border border-blue-100 rounded-xl text-sm text-blue-700 leading-relaxed">
          <strong>How approval works:</strong> When you approve, payment is captured and stock is deducted.
          If you reject, the buyer's payment authorization is released — no charge is made and stock stays unchanged.
        </div>
      )}

      {loading ? (
        <PageLoader />
      ) : orders.length === 0 ? (
        <div className="text-center py-20">
          <Package className="w-16 h-16 mx-auto text-gray-200 mb-4" />
          <h2 className="text-lg font-semibold text-gray-600 mb-1">
            {tab === 'PENDING_APPROVAL' ? 'No pending orders' : 'No orders yet'}
          </h2>
          <p className="text-sm text-gray-400">
            {tab === 'PENDING_APPROVAL'
              ? "You're all caught up — no orders waiting for your action."
              : 'Orders from buyers on your listings will appear here.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map(order => {
            const isPending   = order.status === 'PENDING_APPROVAL';
            const isApproved  = order.status === 'APPROVED';
            const isShipped   = order.status === 'SHIPPED';
            const isExpanded  = expanded.has(order.id);
            const isActing    = actionId === order.id;

            return (
              <div key={order.id} className="card overflow-hidden">
                {/* Card header */}
                <div className="p-5">
                  <div className="flex items-start justify-between gap-4 flex-wrap">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-gray-900">{order.order_number}</span>
                        <StatusBadge status={order.status} />
                        <PaymentBadge status={order.payment_status} />
                      </div>
                      <p className="text-sm text-gray-500 mt-1">
                        Buyer: <span className="font-medium text-gray-700">{order.buyer_name || `User #${order.user_id}`}</span>
                        {' · '}
                        {new Date(order.created_at).toLocaleDateString('en-IN', {
                          day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
                        })}
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-lg font-bold text-gray-900">
                        ₹{Number(order.total).toLocaleString('en-IN')}
                      </p>
                      <p className="text-xs text-gray-400">{order.items?.length || 0} item(s)</p>
                    </div>
                  </div>

                  {/* Items preview */}
                  <div className="mt-4 border border-gray-100 rounded-lg overflow-hidden">
                    {(order.items || []).map((item: any, i: number) => (
                      <div
                        key={item.id}
                        className={`flex items-center gap-3 px-4 py-2.5 text-sm ${
                          i !== 0 ? 'border-t border-gray-50' : ''
                        }`}
                      >
                        <div className="w-9 h-9 bg-gray-100 rounded-md overflow-hidden flex-shrink-0">
                          {item.product_image
                            ? <img src={item.product_image} alt="" className="w-full h-full object-cover" />
                            : <Package className="w-4 h-4 m-auto mt-2.5 text-gray-300" />}
                        </div>
                        <span className="flex-1 text-gray-700 line-clamp-1">{item.product_name}</span>
                        <span className="text-gray-400 flex-shrink-0">×{item.quantity}</span>
                        <span className="font-medium text-gray-900 flex-shrink-0 min-w-[64px] text-right">
                          ₹{Number(item.subtotal).toLocaleString('en-IN')}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Rejection reason (if rejected) */}
                  {order.status === 'REJECTED' && order.rejection_reason && (
                    <div className="mt-3 p-3 bg-red-50 border border-red-100 rounded-lg text-sm text-red-700">
                      <strong>Rejection reason:</strong> {order.rejection_reason}
                    </div>
                  )}

                  {/* Action buttons */}
                  <div className="mt-4 flex flex-wrap gap-2 items-center">
                    {isPending && (
                      <>
                        <button
                          onClick={() => handleApprove(order.id)}
                          disabled={isActing}
                          className="btn-primary text-sm flex items-center gap-1.5"
                        >
                          {isActing ? <Spinner size="sm" /> : <CheckCircle className="w-4 h-4" />}
                          Approve Order
                        </button>
                        <button
                          onClick={() => openReject(order.id)}
                          disabled={isActing}
                          className="text-sm flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 text-red-600 bg-white hover:bg-red-50 transition-colors"
                        >
                          <XCircle className="w-4 h-4" /> Reject
                        </button>
                        <span className="text-xs text-gray-400 ml-1">
                          Payment is held — stock changes only on approval
                        </span>
                      </>
                    )}
                    {isApproved && (
                      <button
                        onClick={() => handleAdvance(order.id, 'SHIPPED')}
                        disabled={isActing}
                        className="btn-secondary text-sm flex items-center gap-1.5"
                      >
                        {isActing ? <Spinner size="sm" /> : <Truck className="w-4 h-4" />}
                        Mark as Shipped
                      </button>
                    )}
                    {isShipped && (
                      <button
                        onClick={() => handleAdvance(order.id, 'DELIVERED')}
                        disabled={isActing}
                        className="btn-secondary text-sm flex items-center gap-1.5"
                      >
                        {isActing ? <Spinner size="sm" /> : <Star className="w-4 h-4" />}
                        Mark as Delivered
                      </button>
                    )}

                    {/* Expand toggle for timeline */}
                    <button
                      onClick={() => toggleExpand(order.id)}
                      className="ml-auto text-xs text-gray-400 hover:text-gray-600 flex items-center gap-1"
                    >
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      {isExpanded ? 'Hide history' : 'Show history'}
                    </button>
                  </div>

                  {/* Status timeline (expanded) */}
                  {isExpanded && (order.status_history?.length > 0) && (
                    <div className="mt-4 pt-4 border-t border-gray-100">
                      <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-3">
                        Order Timeline
                      </p>
                      <div className="space-y-2">
                        {order.status_history.map((h: any, i: number) => (
                          <div key={i} className="flex gap-3 text-sm">
                            <div className="flex flex-col items-center gap-1 flex-shrink-0">
                              <div className="w-2 h-2 rounded-full bg-blue-500 mt-1.5" />
                              {i < order.status_history.length - 1 && (
                                <div className="w-px flex-1 bg-gray-200 min-h-[12px]" />
                              )}
                            </div>
                            <div className="pb-1">
                              <p className="font-medium text-gray-700">{h.note}</p>
                              <p className="text-xs text-gray-400 mt-0.5">
                                {new Date(h.at).toLocaleDateString('en-IN', {
                                  day: 'numeric', month: 'short', year: 'numeric',
                                  hour: '2-digit', minute: '2-digit',
                                })}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Reject modal */}
      {rejectOrderId !== null && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <h2 className="text-lg font-bold text-gray-900 mb-1">Reject this order?</h2>
            <p className="text-sm text-gray-500 mb-5">
              The buyer will see your reason. Payment authorization will be released — no charge will be made.
            </p>
            <div className="mb-5">
              <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                Reason <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <input
                className="input"
                placeholder="e.g. Item out of stock, unable to ship to your location…"
                value={rejectReason}
                onChange={e => setRejectReason(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleReject()}
                autoFocus
              />
            </div>
            <div className="flex gap-3">
              <button
                onClick={handleReject}
                disabled={rejectSubmitting}
                className="flex-1 flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white text-sm font-medium px-4 py-2.5 rounded-lg transition-colors"
              >
                {rejectSubmitting ? <Spinner size="sm" /> : <XCircle className="w-4 h-4" />}
                Confirm Rejection
              </button>
              <button
                onClick={() => setRejectId(null)}
                className="flex-1 btn-secondary text-sm"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
