import React from 'react';
import { Link } from 'react-router-dom';
import { ShoppingCart, Star, Pencil } from 'lucide-react';
import { cartApi } from '../api';
import { useCartStore } from '../store/cartStore';
import { useAuthStore } from '../store/authStore';
import toast from 'react-hot-toast';

interface Product {
  id: number;
  name: string;
  price: number;
  compare_at_price?: number;
  primary_image?: string;
  category_name?: string;
  stock_quantity?: number;
  is_featured?: boolean;
  seller_id?: number;
}

export default function ProductCard({ product }: { product: Product }) {
  const { isAuthenticated, user } = useAuthStore();
  const { setCart } = useCartStore();

  const isOwner = isAuthenticated && user != null && product.seller_id === user.id;
  const isAdmin = user?.role === 'ADMIN';

  const handleAddToCart = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      toast.error('Please login to add items to cart');
      return;
    }
    try {
      const { data } = await cartApi.addItem({
        productId: product.id,
        sellerId: product.seller_id ?? 0,
        productName: product.name,
        productImage: product.primary_image,
        price: product.price,
        quantity: 1,
      });
      setCart(data.data.cart);
      toast.success('Added to cart');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to add to cart');
    }
  };

  const discount = product.compare_at_price
    ? Math.round((1 - product.price / product.compare_at_price) * 100)
    : 0;

  return (
    <Link to={`/products/${product.id}`} className="group card overflow-hidden hover:shadow-md transition-shadow">
      <div className="relative aspect-square bg-gray-100 overflow-hidden">
        {product.primary_image ? (
          <img
            src={product.primary_image}
            alt={product.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
            <ShoppingCart className="w-12 h-12 text-blue-300" />
          </div>
        )}
        {product.is_featured && !isOwner && (
          <span className="absolute top-2 left-2 badge bg-yellow-100 text-yellow-700">
            <Star className="w-3 h-3 mr-1" /> Featured
          </span>
        )}
        {isOwner && (
          <span className="absolute top-2 left-2 badge bg-blue-600 text-white">Your Listing</span>
        )}
        {discount > 0 && (
          <span className="absolute top-2 right-2 badge bg-red-100 text-red-700">-{discount}%</span>
        )}
        {product.stock_quantity === 0 && !isOwner && (
          <div className="absolute inset-0 bg-black bg-opacity-40 flex items-center justify-center">
            <span className="text-white font-semibold text-sm">Out of Stock</span>
          </div>
        )}
      </div>
      <div className="p-3">
        {product.category_name && (
          <p className="text-xs text-blue-600 font-medium mb-1">{product.category_name}</p>
        )}
        <h3 className="text-sm font-medium text-gray-900 line-clamp-2 mb-2 group-hover:text-blue-600 transition-colors">
          {product.name}
        </h3>
        <div className="flex items-center gap-2 mb-3">
          <span className="text-base font-bold text-gray-900">₹{Number(product.price).toLocaleString('en-IN')}</span>
          {product.compare_at_price && (
            <span className="text-xs text-gray-400 line-through">₹{Number(product.compare_at_price).toLocaleString('en-IN')}</span>
          )}
        </div>
        {isOwner ? (
          <Link
            to="/my-listings"
            onClick={e => e.stopPropagation()}
            className="w-full text-xs py-1.5 flex items-center justify-center gap-1.5 rounded-lg border border-blue-200 text-blue-700 bg-blue-50 hover:bg-blue-100 transition-colors"
          >
            <Pencil className="w-3.5 h-3.5" /> Edit Listing
          </Link>
        ) : isAdmin ? (
          <div className="w-full text-xs py-1.5 flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 text-gray-400 bg-gray-50 cursor-not-allowed">
            Admin cannot purchase
          </div>
        ) : (
          <button
            onClick={handleAddToCart}
            disabled={product.stock_quantity === 0}
            className="btn-primary w-full text-xs py-1.5 disabled:opacity-50"
          >
            <ShoppingCart className="w-3.5 h-3.5 mr-1.5" />
            Add to Cart
          </button>
        )}
      </div>
    </Link>
  );
}
