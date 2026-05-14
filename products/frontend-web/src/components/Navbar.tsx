import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShoppingCart, User, LogOut, LayoutDashboard, Menu, X, Package, PlusCircle, Inbox } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { useCartStore } from '../store/cartStore';
import { authApi } from '../api';
import toast from 'react-hot-toast';

export default function Navbar() {
  const { user, isAuthenticated, logout, refreshToken } = useAuthStore() as any;
  const { cart } = useCartStore();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = async () => {
    try {
      if (refreshToken) await authApi.logout(refreshToken);
    } catch {}
    logout();
    navigate('/login');
    toast.success('Logged out');
  };

  const cartCount = cart?.itemCount || 0;
  const isAdmin = user?.role === 'ADMIN';
  const isBuyer = isAuthenticated && !isAdmin;

  return (
    <nav className="bg-white border-b border-gray-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <Link to="/" className="flex items-center gap-2">
            <Package className="w-7 h-7 text-blue-600" />
            <span className="text-xl font-bold text-gray-900">MarketPlace</span>
          </Link>

          <div className="hidden md:flex items-center gap-6">
            <Link to="/marketplace" className="text-gray-600 hover:text-blue-600 text-sm font-medium transition-colors">
              Browse
            </Link>
            {isAuthenticated && !isAdmin && (
              <Link to="/my-listings" className="text-gray-600 hover:text-blue-600 text-sm font-medium transition-colors">
                Sell
              </Link>
            )}
            {isAuthenticated && !isAdmin && (
              <Link to="/seller/orders" className="text-gray-600 hover:text-blue-600 text-sm font-medium transition-colors">
                Order Requests
              </Link>
            )}
            {isAdmin && (
              <Link to="/admin" className="text-gray-600 hover:text-blue-600 text-sm font-medium transition-colors">
                Admin
              </Link>
            )}
          </div>

          <div className="hidden md:flex items-center gap-3">
            {isAuthenticated ? (
              <>
                {isBuyer && (
                  <Link to="/cart" className="relative p-2 text-gray-600 hover:text-blue-600 transition-colors">
                    <ShoppingCart className="w-5 h-5" />
                    {cartCount > 0 && (
                      <span className="absolute -top-1 -right-1 bg-blue-600 text-white text-xs w-5 h-5 rounded-full flex items-center justify-center font-medium">
                        {cartCount > 9 ? '9+' : cartCount}
                      </span>
                    )}
                  </Link>
                )}
                {isBuyer && (
                  <Link to="/orders" className="text-gray-600 hover:text-blue-600 p-2 transition-colors" title="My Orders">
                    <Package className="w-5 h-5" />
                  </Link>
                )}
                {!isAdmin && (
                  <Link to="/seller/orders" className="text-gray-600 hover:text-blue-600 p-2 transition-colors" title="Order Requests">
                    <Inbox className="w-5 h-5" />
                  </Link>
                )}
                <Link to="/profile" className="text-gray-600 hover:text-blue-600 p-2 transition-colors" title="Profile">
                  <User className="w-5 h-5" />
                </Link>
                {isAdmin && (
                  <Link to="/admin" className="text-gray-600 hover:text-blue-600 p-2 transition-colors" title="Admin Dashboard">
                    <LayoutDashboard className="w-5 h-5" />
                  </Link>
                )}
                {!isAdmin && (
                  <Link to="/my-listings" className="btn-primary text-sm flex items-center gap-1.5">
                    <PlusCircle className="w-4 h-4" /> Sell
                  </Link>
                )}
                <button onClick={handleLogout} className="text-gray-600 hover:text-red-600 p-2 transition-colors" title="Sign out">
                  <LogOut className="w-5 h-5" />
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn-secondary text-sm">Sign in</Link>
                <Link to="/register" className="btn-primary text-sm">Get started</Link>
              </>
            )}
          </div>

          <button className="md:hidden p-2" onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="md:hidden border-t border-gray-100 bg-white px-4 py-3 space-y-2">
          <Link to="/marketplace" className="block py-2 text-gray-700 text-sm" onClick={() => setMenuOpen(false)}>Browse Products</Link>
          {isAuthenticated ? (
            <>
              {isBuyer && (
                <>
                  <Link to="/my-listings" className="block py-2 text-gray-700 text-sm" onClick={() => setMenuOpen(false)}>My Listings (Sell)</Link>
                  <Link to="/seller/orders" className="block py-2 text-gray-700 text-sm" onClick={() => setMenuOpen(false)}>Order Requests</Link>
                  <Link to="/cart" className="block py-2 text-gray-700 text-sm" onClick={() => setMenuOpen(false)}>Cart {cartCount > 0 && `(${cartCount})`}</Link>
                  <Link to="/orders" className="block py-2 text-gray-700 text-sm" onClick={() => setMenuOpen(false)}>My Orders</Link>
                </>
              )}
              <Link to="/profile" className="block py-2 text-gray-700 text-sm" onClick={() => setMenuOpen(false)}>Profile</Link>
              {isAdmin && <Link to="/admin" className="block py-2 text-gray-700 text-sm" onClick={() => setMenuOpen(false)}>Admin Dashboard</Link>}
              <button onClick={() => { handleLogout(); setMenuOpen(false); }} className="block py-2 text-red-600 text-sm w-full text-left">Sign out</button>
            </>
          ) : (
            <>
              <Link to="/login" className="block py-2 text-gray-700 text-sm" onClick={() => setMenuOpen(false)}>Sign in</Link>
              <Link to="/register" className="block py-2 text-blue-600 text-sm font-medium" onClick={() => setMenuOpen(false)}>Get started</Link>
            </>
          )}
        </div>
      )}
    </nav>
  );
}
