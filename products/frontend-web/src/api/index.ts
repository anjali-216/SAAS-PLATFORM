import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    if (error.response?.status === 401) {
      const refreshToken = localStorage.getItem('refreshToken');
      if (refreshToken) {
        try {
          const { data } = await axios.post(
            `${import.meta.env.VITE_API_BASE_URL || '/api'}/auth/refresh`,
            { refreshToken },
          );
          localStorage.setItem('accessToken', data.data.accessToken);
          localStorage.setItem('refreshToken', data.data.refreshToken);
          error.config.headers.Authorization = `Bearer ${data.data.accessToken}`;
          return api.request(error.config);
        } catch {
          localStorage.clear();
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  },
);

export const authApi = {
  register: (data: any) => api.post('/auth/register', data),
  login: (data: any) => api.post('/auth/login', data),
  logout: (refreshToken: string) => api.post('/auth/logout', { refreshToken }),
  getMe: () => api.get('/users/me'),
  updateMe: (data: any) => api.patch('/users/me', data),
};

export const productsApi = {
  getAll: (params?: any) => api.get('/products', { params }),
  getOne: (id: number) => api.get(`/products/${id}`),
  create: (data: any) => api.post('/products', data),
  update: (id: number, data: any) => api.patch(`/products/${id}`, data),
  delete: (id: number) => api.delete(`/products/${id}`),
};

export const categoriesApi = {
  getAll:  () => api.get('/categories'),
  create:  (data: any) => api.post('/categories', data),
  delete:  (id: number) => api.delete(`/categories/${id}`),
};

export const cartApi = {
  get: () => api.get('/cart'),
  addItem: (data: { productId: number; sellerId: number; productName: string; productImage?: string; price: number; quantity?: number }) => api.post('/cart/items', data),
  updateItem: (id: number, quantity: number) => api.patch(`/cart/items/${id}`, { quantity }),
  removeItem: (id: number) => api.delete(`/cart/items/${id}`),
};

export const ordersApi = {
  create: (data: any) => api.post('/orders', data),
  getAll: (params?: any) => api.get('/orders', { params }),
  getOne: (id: number) => api.get(`/orders/${id}`),
  updateStatus: (id: number, status: string) => api.patch(`/orders/${id}/status`, { status }),
  adminGetAll: (params?: any) => api.get('/orders/admin/all', { params }),
  // Seller
  sellerGetAll: (params?: any) => api.get('/orders/seller/requests', { params }),
  approve: (id: number) => api.patch(`/orders/${id}/approve`),
  reject: (id: number, reason?: string) => api.patch(`/orders/${id}/reject`, { reason }),
  advance: (id: number, status: string) => api.patch(`/orders/${id}/advance`, { status }),
};

export default api;
