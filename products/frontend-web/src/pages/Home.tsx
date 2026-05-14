import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ShoppingBag, Shield, Zap, Star } from 'lucide-react';
import { productsApi } from '../api';
import { useAuthStore } from '../store/authStore';
import ProductCard from '../components/ProductCard';
import { ProductCardSkeleton } from '../components/Loader';

export default function Home() {
  const { isAuthenticated } = useAuthStore() as any;
  const [featured, setFeatured] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    productsApi.getAll({ isFeatured: true, limit: 8 })
      .then(({ data }) => setFeatured(data.data?.products || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      {/* Hero */}
      <section className="bg-gradient-to-br from-blue-600 to-indigo-700 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 md:py-28">
          <div className="max-w-2xl">
            <h1 className="text-4xl md:text-5xl font-bold leading-tight mb-4">
              Buy & Sell Anything,<br />
              <span className="text-blue-200">Anywhere.</span>
            </h1>
            <p className="text-lg text-blue-100 mb-8">
              Discover millions of products from verified sellers. Shop smarter, sell faster.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <Link to="/marketplace" className="inline-flex items-center justify-center px-6 py-3 bg-white text-blue-700 font-semibold rounded-lg hover:bg-blue-50 transition-colors">
                Start Shopping <ArrowRight className="ml-2 w-4 h-4" />
              </Link>
              <Link
                to={isAuthenticated ? '/my-listings' : '/register'}
                className="inline-flex items-center justify-center px-6 py-3 border border-white/30 text-white font-semibold rounded-lg hover:bg-white/10 transition-colors"
              >
                Start Selling
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-14 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              { icon: ShoppingBag, title: 'Millions of Products', desc: 'Browse across hundreds of categories from top sellers worldwide.' },
              { icon: Shield, title: 'Secure Payments', desc: 'Every transaction is protected. Shop with confidence, always.' },
              { icon: Zap, title: 'Fast Delivery', desc: 'Get your orders delivered quickly with real-time tracking.' },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="text-center p-6">
                <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                  <Icon className="w-6 h-6 text-blue-600" />
                </div>
                <h3 className="text-base font-semibold text-gray-900 mb-2">{title}</h3>
                <p className="text-sm text-gray-500">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Products */}
      <section className="py-14 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                <Star className="w-6 h-6 text-yellow-500" /> Featured Products
              </h2>
              <p className="text-sm text-gray-500 mt-1">Hand-picked for you</p>
            </div>
            <Link to="/marketplace" className="text-sm text-blue-600 font-medium hover:underline flex items-center gap-1">
              View all <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {loading
              ? Array.from({ length: 8 }).map((_, i) => <ProductCardSkeleton key={i} />)
              : featured.length > 0
                ? featured.map((p) => <ProductCard key={p.id} product={p} />)
                : (
                  <div className="col-span-full text-center py-16 text-gray-400">
                    <ShoppingBag className="w-12 h-12 mx-auto mb-3 opacity-30" />
                    <p>No featured products yet.</p>
                    <Link to="/marketplace" className="text-blue-600 text-sm mt-2 inline-block">Browse all products</Link>
                  </div>
                )
            }
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 bg-blue-600">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <h2 className="text-2xl md:text-3xl font-bold text-white mb-4">Ready to start selling?</h2>
          <p className="text-blue-100 mb-6">Join thousands of sellers who trust MarketPlace to grow their business.</p>
          <Link
            to={isAuthenticated ? '/my-listings' : '/register'}
            className="inline-flex items-center px-6 py-3 bg-white text-blue-700 font-semibold rounded-lg hover:bg-blue-50 transition-colors"
          >
            {isAuthenticated ? 'Go to My Listings' : 'Create Free Account'} <ArrowRight className="ml-2 w-4 h-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
