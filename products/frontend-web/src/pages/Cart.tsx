import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2, ShoppingBag, ArrowRight } from 'lucide-react';
import { cartApi } from '../api';
import { useCartStore } from '../store/cartStore';
import { PageLoader } from '../components/Loader';
import toast from 'react-hot-toast';

export default function Cart() {
  const { cart, setCart } = useCartStore();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    cartApi.get()
      .then(({ data }) => setCart(data.data?.cart))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const updateQty = async (itemId: number, qty: number) => {
    try {
      const { data } = await cartApi.updateItem(itemId, qty);
      setCart(data.data?.cart);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update');
    }
  };

  const removeItem = async (itemId: number) => {
    try {
      const { data } = await cartApi.removeItem(itemId);
      setCart(data.data?.cart);
      toast.success('Item removed');
    } catch {
      toast.error('Failed to remove item');
    }
  };

  if (loading) return <div className="max-w-4xl mx-auto px-4 py-8"><PageLoader /></div>;

  const items = cart?.items || [];

  if (!items.length) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center">
        <ShoppingBag className="w-16 h-16 mx-auto text-gray-300 mb-4" />
        <h2 className="text-xl font-semibold text-gray-700 mb-2">Your cart is empty</h2>
        <p className="text-gray-500 text-sm mb-6">Looks like you haven't added any products yet.</p>
        <Link to="/marketplace" className="btn-primary">Start Shopping</Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Shopping Cart ({cart?.itemCount || 0} items)</h1>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-3">
          {items.map((item: any) => (
            <div key={item.id} className="card p-4 flex gap-4">
              <div className="w-20 h-20 rounded-lg bg-gray-100 overflow-hidden flex-shrink-0">
                {item.product_image
                  ? <img src={item.product_image} alt={item.product_name} className="w-full h-full object-cover" />
                  : <div className="w-full h-full flex items-center justify-center"><ShoppingBag className="w-6 h-6 text-gray-300" /></div>
                }
              </div>
              <div className="flex-1 min-w-0">
                <Link to={`/products/${item.product_id}`} className="text-sm font-medium text-gray-900 hover:text-blue-600 line-clamp-2">
                  {item.product_name}
                </Link>
                <p className="text-sm font-semibold text-gray-900 mt-1">₹{Number(item.price).toLocaleString('en-IN')}</p>
                <div className="flex items-center gap-3 mt-2">
                  <div className="flex items-center border border-gray-200 rounded-lg overflow-hidden">
                    <button onClick={() => updateQty(item.id, Math.max(1, item.quantity - 1))} className="px-2 py-1 text-gray-600 hover:bg-gray-50 text-sm">−</button>
                    <span className="px-3 py-1 text-sm">{item.quantity}</span>
                    <button onClick={() => updateQty(item.id, item.quantity + 1)} className="px-2 py-1 text-gray-600 hover:bg-gray-50 text-sm">+</button>
                  </div>
                  <button onClick={() => removeItem(item.id)} className="text-red-500 hover:text-red-700">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm font-bold text-gray-900">₹{(Number(item.price) * item.quantity).toLocaleString('en-IN')}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Summary */}
        <div className="lg:col-span-1">
          <div className="card p-5 sticky top-20">
            <h2 className="text-base font-semibold text-gray-900 mb-4">Order Summary</h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal ({cart?.itemCount || 0} items)</span>
                <span>₹{Number(cart?.subtotal || 0).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Shipping</span>
                <span className="text-green-600">Free</span>
              </div>
              <div className="border-t pt-2 flex justify-between font-bold text-gray-900 text-base">
                <span>Total</span>
                <span>₹{Number(cart?.subtotal || 0).toLocaleString('en-IN')}</span>
              </div>
            </div>
            <Link to="/checkout" className="btn-primary w-full mt-5 py-2.5 flex items-center justify-center gap-2">
              Proceed to Checkout <ArrowRight className="w-4 h-4" />
            </Link>
            <Link to="/marketplace" className="btn-secondary w-full mt-2 py-2 text-sm text-center block">
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
