import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Package, MapPin } from 'lucide-react';
import { ordersApi } from '../api';
import { PageLoader } from '../components/Loader';
import StatusBadge, { PaymentBadge } from '../components/StatusBadge';

export default function OrderDetail() {
  const { id } = useParams();
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    ordersApi.getOne(Number(id))
      .then(({ data }) => setOrder(data.data?.order))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="max-w-3xl mx-auto px-4 py-8"><PageLoader /></div>;
  if (!order) return (
    <div className="max-w-3xl mx-auto px-4 py-20 text-center">
      <h2 className="text-xl font-semibold">Order not found</h2>
      <Link to="/orders" className="text-blue-600 hover:underline text-sm mt-2 block">← Back to orders</Link>
    </div>
  );

  const addr = order.shipping_address;
  const history: any[] = Array.isArray(order.status_history) ? order.status_history : [];

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      <Link to="/orders" className="inline-flex items-center text-sm text-gray-500 hover:text-blue-600 mb-6">
        <ArrowLeft className="w-4 h-4 mr-1" /> Back to Orders
      </Link>

      {/* Title + badges */}
      <div className="flex items-start justify-between mb-6 flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">{order.order_number}</h1>
          <p className="text-sm text-gray-500 mt-1">
            Placed on {new Date(order.created_at).toLocaleDateString('en-IN', {
              day: 'numeric', month: 'long', year: 'numeric',
            })}
            {order.seller_name && (
              <> · Seller: <span className="font-medium text-gray-700">{order.seller_name}</span></>
            )}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <StatusBadge status={order.status} />
          {order.payment_status && <PaymentBadge status={order.payment_status} />}
        </div>
      </div>

      {/* Rejection banner */}
      {order.status === 'REJECTED' && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
          <p className="font-semibold mb-0.5">Order Rejected</p>
          <p>
            {order.rejection_reason
              ? <>Reason: {order.rejection_reason}</>
              : 'The seller was unable to fulfill this order.'}
          </p>
          <p className="mt-1 text-red-500 text-xs">
            Your payment authorization has been released — no charge was made.
          </p>
        </div>
      )}

      {/* Pending approval info banner */}
      {order.status === 'PENDING_APPROVAL' && (
        <div className="mb-4 p-4 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-700">
          <p className="font-semibold mb-0.5">Awaiting Seller Approval</p>
          <p>Your order has been sent to the seller. Payment will only be captured once they approve.</p>
        </div>
      )}

      {/* Items */}
      <div className="card p-5 mb-4">
        <h2 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <Package className="w-4 h-4 text-blue-600" /> Items ({order.items?.length || 0})
        </h2>
        <div className="divide-y divide-gray-50">
          {order.items?.map((item: any) => (
            <div key={item.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
              <div className="w-14 h-14 bg-gray-100 rounded-lg overflow-hidden flex-shrink-0">
                {item.product_image
                  ? <img src={item.product_image} alt={item.product_name} className="w-full h-full object-cover" />
                  : <div className="w-full h-full flex items-center justify-center">
                      <Package className="w-5 h-5 text-gray-300" />
                    </div>
                }
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium text-gray-900">{item.product_name}</p>
                <p className="text-xs text-gray-500 mt-0.5">
                  Qty: {item.quantity} · ₹{Number(item.price).toLocaleString('en-IN')} each
                </p>
              </div>
              <p className="text-sm font-semibold text-gray-900 flex-shrink-0">
                ₹{Number(item.subtotal).toLocaleString('en-IN')}
              </p>
            </div>
          ))}
        </div>
        <div className="border-t mt-4 pt-4 space-y-1 text-sm">
          <div className="flex justify-between text-gray-600">
            <span>Subtotal</span>
            <span>₹{Number(order.subtotal).toLocaleString('en-IN')}</span>
          </div>
          <div className="flex justify-between text-gray-600">
            <span>Shipping</span>
            <span>
              {Number(order.shipping_fee) > 0
                ? `₹${Number(order.shipping_fee).toLocaleString('en-IN')}`
                : <span className="text-green-600">Free</span>}
            </span>
          </div>
          <div className="flex justify-between font-bold text-gray-900 text-base">
            <span>Total</span>
            <span>₹{Number(order.total).toLocaleString('en-IN')}</span>
          </div>
        </div>
      </div>

      {/* Status timeline */}
      {history.length > 0 && (
        <div className="card p-5 mb-4">
          <h2 className="font-semibold text-gray-900 mb-4">Order Timeline</h2>
          <div className="space-y-1">
            {history.map((h: any, i: number) => (
              <div key={i} className="flex gap-3 text-sm">
                <div className="flex flex-col items-center gap-1 flex-shrink-0">
                  <div className="w-2.5 h-2.5 rounded-full bg-blue-500 mt-1" />
                  {i < history.length - 1 && (
                    <div className="w-px flex-1 bg-gray-200 min-h-[16px]" />
                  )}
                </div>
                <div className="pb-3">
                  <p className="font-medium text-gray-800">{h.note}</p>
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

      {/* Shipping address */}
      {addr && (
        <div className="card p-5">
          <h2 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
            <MapPin className="w-4 h-4 text-blue-600" /> Shipping Address
          </h2>
          <p className="text-sm text-gray-600 leading-relaxed">
            {addr.street}<br />
            {addr.city}, {addr.state} {addr.postalCode}<br />
            {addr.country}
          </p>
        </div>
      )}
    </div>
  );
}
