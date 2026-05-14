import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, CheckCircle } from 'lucide-react';
import { cartApi, ordersApi } from '../api';
import { useCartStore } from '../store/cartStore';
import { Spinner, PageLoader } from '../components/Loader';
import toast from 'react-hot-toast';

export default function Checkout() {
  const { cart, setCart, clearCart } = useCartStore();
  const [loading, setLoading] = useState(!cart);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const [address, setAddress] = useState({
    street: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'India',
  });

  useEffect(() => {
    if (!cart) {
      cartApi.get()
        .then(({ data }) => setCart(data.data?.cart))
        .catch(() => {})
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!address.street || !address.city || !address.state || !address.postalCode) {
      toast.error('Please fill all address fields');
      return;
    }
    if (!cart?.items?.length) { toast.error('Cart is empty'); return; }

    setSubmitting(true);
    try {
      const { data } = await ordersApi.create({ shippingAddress: address, shippingFee: 0 });
      clearCart();
      const count = data.data?.orders?.length ?? 1;
      toast.success(count === 1 ? 'Order placed — awaiting seller approval' : `${count} orders placed — awaiting seller approvals`);
      navigate('/orders');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to place order');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="max-w-4xl mx-auto px-4 py-8"><PageLoader /></div>;

  const items = cart?.items || [];
  if (!items.length) {
    navigate('/cart');
    return null;
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Checkout</h1>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="card p-5">
            <h2 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-blue-600" /> Shipping Address
            </h2>
            <div className="space-y-3">
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1 block">Street Address</label>
                <input className="input" placeholder="123 Main Street" value={address.street} onChange={(e) => setAddress({ ...address, street: e.target.value })} required />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1 block">City</label>
                  <input className="input" placeholder="Mumbai" value={address.city} onChange={(e) => setAddress({ ...address, city: e.target.value })} required />
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1 block">State</label>
                  <input className="input" placeholder="Maharashtra" value={address.state} onChange={(e) => setAddress({ ...address, state: e.target.value })} required />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1 block">Postal Code</label>
                  <input className="input" placeholder="400001" value={address.postalCode} onChange={(e) => setAddress({ ...address, postalCode: e.target.value })} required />
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1 block">Country</label>
                  <input className="input" value={address.country} onChange={(e) => setAddress({ ...address, country: e.target.value })} required />
                </div>
              </div>
            </div>
          </div>

          <button type="submit" className="btn-primary w-full py-3 text-base" disabled={submitting}>
            {submitting ? <Spinner size="sm" /> : <><CheckCircle className="w-5 h-5 mr-2" /> Place Order</>}
          </button>
        </form>

        {/* Order Summary */}
        <div className="card p-5 h-fit">
          <h2 className="font-semibold text-gray-900 mb-4">Order Summary</h2>
          <div className="space-y-3 mb-4">
            {items.map((item: any) => (
              <div key={item.id} className="flex justify-between text-sm">
                <span className="text-gray-600 line-clamp-1 flex-1 mr-2">{item.product_name} × {item.quantity}</span>
                <span className="font-medium text-gray-900 flex-shrink-0">₹{(Number(item.price) * item.quantity).toLocaleString('en-IN')}</span>
              </div>
            ))}
          </div>
          <div className="border-t pt-3 space-y-1 text-sm">
            <div className="flex justify-between text-gray-600"><span>Subtotal</span><span>₹{Number(cart?.subtotal || 0).toLocaleString('en-IN')}</span></div>
            <div className="flex justify-between text-gray-600"><span>Shipping</span><span className="text-green-600">Free</span></div>
            <div className="flex justify-between font-bold text-gray-900 text-base pt-1">
              <span>Total</span><span>₹{Number(cart?.subtotal || 0).toLocaleString('en-IN')}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
