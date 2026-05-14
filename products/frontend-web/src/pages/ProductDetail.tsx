import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ShoppingCart, ArrowLeft, Tag, Package, Pencil } from 'lucide-react';
import { productsApi, cartApi } from '../api';
import { useCartStore } from '../store/cartStore';
import { useAuthStore } from '../store/authStore';
import { PageLoader } from '../components/Loader';
import StatusBadge from '../components/StatusBadge';
import toast from 'react-hot-toast';

export default function ProductDetail() {
  const { id } = useParams();
  const [product, setProduct] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [qty, setQty] = useState(1);
  const [addingToCart, setAddingToCart] = useState(false);
  const [selectedImage, setSelectedImage] = useState(0);
  const { isAuthenticated, user } = useAuthStore();
  const { setCart } = useCartStore();

  useEffect(() => {
    productsApi.getOne(Number(id))
      .then(({ data }) => setProduct(data.data?.product))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  const isOwner = isAuthenticated && user != null && product && product.seller_id === user.id;
  const isAdmin = user?.role === 'ADMIN';

  const handleAddToCart = async () => {
    if (!isAuthenticated) { toast.error('Please login first'); return; }
    setAddingToCart(true);
    try {
      const { data } = await cartApi.addItem({
        productId: product.id,
        sellerId: product.seller_id ?? 0,
        productName: product.name,
        productImage: product.images?.[0]?.url,
        price: product.price,
        quantity: qty,
      });
      setCart(data.data.cart);
      toast.success(`${qty} item(s) added to cart`);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to add to cart');
    } finally {
      setAddingToCart(false);
    }
  };

  if (loading) return <div className="max-w-7xl mx-auto px-4 py-8"><PageLoader /></div>;
  if (!product) return (
    <div className="max-w-7xl mx-auto px-4 py-20 text-center">
      <Package className="w-16 h-16 mx-auto text-gray-300 mb-4" />
      <h2 className="text-xl font-semibold text-gray-700 mb-2">Product not found</h2>
      <Link to="/marketplace" className="text-blue-600 hover:underline text-sm">← Back to marketplace</Link>
    </div>
  );

  const allImages = product.images?.length ? product.images : [];
  const displayImage = allImages[selectedImage]?.url || product.primary_image;
  const discount = product.compare_at_price
    ? Math.round((1 - product.price / product.compare_at_price) * 100)
    : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Link to="/marketplace" className="inline-flex items-center text-sm text-gray-500 hover:text-blue-600 mb-6">
        <ArrowLeft className="w-4 h-4 mr-1" /> Back to Marketplace
      </Link>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
        {/* Images */}
        <div>
          <div className="aspect-square bg-gray-100 rounded-xl overflow-hidden mb-3">
            {displayImage
              ? <img src={displayImage} alt={product.name} className="w-full h-full object-cover" />
              : <div className="w-full h-full flex items-center justify-center"><Package className="w-20 h-20 text-gray-300" /></div>
            }
          </div>
          {allImages.length > 1 && (
            <div className="flex gap-2 overflow-x-auto">
              {allImages.map((img: any, i: number) => (
                <button key={i} onClick={() => setSelectedImage(i)} className={`w-16 h-16 rounded-lg overflow-hidden border-2 flex-shrink-0 ${selectedImage === i ? 'border-blue-600' : 'border-gray-200'}`}>
                  <img src={img.url} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Info */}
        <div>
          {product.category_name && (
            <span className="text-xs font-medium text-blue-600 uppercase tracking-wider">{product.category_name}</span>
          )}
          <h1 className="text-2xl font-bold text-gray-900 mt-1 mb-3">{product.name}</h1>

          <div className="flex items-baseline gap-3 mb-4">
            <span className="text-3xl font-bold text-gray-900">₹{Number(product.price).toLocaleString('en-IN')}</span>
            {product.compare_at_price && (
              <>
                <span className="text-lg text-gray-400 line-through">₹{Number(product.compare_at_price).toLocaleString('en-IN')}</span>
                <span className="badge bg-red-100 text-red-700">{discount}% OFF</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 mb-6">
            {product.stock_quantity > 0
              ? <StatusBadge status="ACTIVE" />
              : <StatusBadge status="INACTIVE" />
            }
            {product.stock_quantity > 0 && <span className="text-xs text-gray-500">{product.stock_quantity} in stock</span>}
          </div>

          {product.description && (
            <p className="text-sm text-gray-600 leading-relaxed mb-6">{product.description}</p>
          )}

          {product.tags?.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-6">
              {product.tags.map((tag: string) => (
                <span key={tag} className="inline-flex items-center gap-1 badge bg-gray-100 text-gray-600">
                  <Tag className="w-3 h-3" /> {tag}
                </span>
              ))}
            </div>
          )}

          {isOwner ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 px-4 py-3 bg-blue-50 border border-blue-200 rounded-xl text-blue-700 text-sm font-medium">
                <Pencil className="w-4 h-4 flex-shrink-0" />
                This is your listing
              </div>
              <Link
                to="/my-listings"
                className="btn-primary w-full py-3 text-base flex items-center justify-center gap-2"
              >
                <Pencil className="w-5 h-5" /> Edit Listing
              </Link>
            </div>
          ) : isAdmin ? (
            <div className="flex items-center gap-2 px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-gray-500 text-sm">
              Admin accounts are for platform management only and cannot purchase products.
            </div>
          ) : (
            <>
              {product.stock_quantity > 0 && (
                <div className="flex items-center gap-3 mb-4">
                  <label className="text-sm font-medium text-gray-700">Qty:</label>
                  <div className="flex items-center border border-gray-300 rounded-lg overflow-hidden">
                    <button onClick={() => setQty(Math.max(1, qty - 1))} className="px-3 py-2 text-gray-600 hover:bg-gray-50">−</button>
                    <span className="px-4 py-2 text-sm font-medium">{qty}</span>
                    <button onClick={() => setQty(Math.min(product.stock_quantity, qty + 1))} className="px-3 py-2 text-gray-600 hover:bg-gray-50">+</button>
                  </div>
                </div>
              )}
              <button
                onClick={handleAddToCart}
                disabled={addingToCart || product.stock_quantity === 0}
                className="btn-primary w-full py-3 text-base disabled:opacity-50"
              >
                <ShoppingCart className="w-5 h-5 mr-2" />
                {product.stock_quantity === 0 ? 'Out of Stock' : addingToCart ? 'Adding...' : 'Add to Cart'}
              </button>
            </>
          )}

          {product.sku && <p className="text-xs text-gray-400 mt-4">SKU: {product.sku}</p>}
        </div>
      </div>
    </div>
  );
}
