import React from 'react';
import { Link } from 'react-router-dom';
import { Package } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-white border-t border-gray-200 mt-auto">
      <div className="max-w-7xl mx-auto px-4 py-10">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="col-span-1 md:col-span-2">
            <Link to="/" className="flex items-center gap-2 mb-3">
              <Package className="w-6 h-6 text-blue-600" />
              <span className="text-lg font-bold text-gray-900">MarketPlace</span>
            </Link>
            <p className="text-sm text-gray-500 max-w-xs">
              A production-grade marketplace platform to buy and sell anything.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-gray-700 mb-3">Shop</h3>
            <ul className="space-y-2">
              <li><Link to="/marketplace" className="text-sm text-gray-500 hover:text-blue-600">Browse Products</Link></li>
              <li><Link to="/cart" className="text-sm text-gray-500 hover:text-blue-600">Cart</Link></li>
              <li><Link to="/orders" className="text-sm text-gray-500 hover:text-blue-600">Orders</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-gray-700 mb-3">Account</h3>
            <ul className="space-y-2">
              <li><Link to="/login" className="text-sm text-gray-500 hover:text-blue-600">Sign in</Link></li>
              <li><Link to="/register" className="text-sm text-gray-500 hover:text-blue-600">Register</Link></li>
              <li><Link to="/profile" className="text-sm text-gray-500 hover:text-blue-600">Profile</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-gray-100 mt-8 pt-6 text-center">
          <p className="text-sm text-gray-400">© {new Date().getFullYear()} MarketPlace. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
