import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { useAuthStore } from '@/stores/auth';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = useAuthStore.getState().accessToken;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

    // Handle 401 errors (token expired)
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        await useAuthStore.getState().refreshAuth();
        
        const token = useAuthStore.getState().accessToken;
        if (token) {
          originalRequest.headers.Authorization = `Bearer ${token}`;
        }
        
        return api(originalRequest);
      } catch {
        useAuthStore.getState().logout();
        window.location.href = '/auth/login';
        return Promise.reject(error);
      }
    }

    return Promise.reject(error);
  }
);

export default api;

// API endpoints
export const deviceApi = {
  getAll: () => api.get('/api/devices'),
  getById: (id: string) => api.get(`/api/devices/${id}`),
  create: (data: unknown) => api.post('/api/devices', data),
  update: (id: string, data: unknown) => api.put(`/api/devices/${id}`, data),
  delete: (id: string) => api.delete(`/api/devices/${id}`),
  register: (id: string) => api.post(`/api/devices/${id}/register`),
  revoke: (id: string) => api.post(`/api/devices/${id}/revoke`),
  sendCommand: (id: string, command: string, params: unknown) =>
    api.post(`/api/devices/${id}/commands`, { command, params }),
  getData: (id: string, params?: { startDate?: string; endDate?: string }) =>
    api.get(`/api/devices/${id}/data`, { params }),
};

export const edgeServerApi = {
  getAll: () => api.get('/api/edge-servers'),
  getById: (id: string) => api.get(`/api/edge-servers/${id}`),
  create: (data: unknown) => api.post('/api/edge-servers', data),
  update: (id: string, data: unknown) => api.put(`/api/edge-servers/${id}`, data),
  delete: (id: string) => api.delete(`/api/edge-servers/${id}`),
  getDevices: (id: string) => api.get(`/api/edge-servers/${id}/devices`),
};

export const policyApi = {
  getAll: () => api.get('/api/policies'),
  getById: (id: string) => api.get(`/api/policies/${id}`),
  create: (data: unknown) => api.post('/api/policies', data),
  update: (id: string, data: unknown) => api.put(`/api/policies/${id}`, data),
  delete: (id: string) => api.delete(`/api/policies/${id}`),
  evaluate: (data: unknown) => api.post('/api/policies/evaluate', data),
};

export const blockchainApi = {
  getTransactions: (params?: { type?: string; status?: string }) =>
    api.get('/api/blockchain/transactions', { params }),
  getTransaction: (txHash: string) => api.get(`/api/blockchain/transactions/${txHash}`),
  registerIdentity: (deviceId: string) =>
    api.post('/api/blockchain/register-identity', { deviceId }),
  revokeIdentity: (deviceId: string) =>
    api.post('/api/blockchain/revoke-identity', { deviceId }),
};

export const userApi = {
  getProfile: () => api.get('/api/users/profile'),
  updateProfile: (data: unknown) => api.put('/api/users/profile', data),
  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    api.put('/api/users/password', data),
};

export const dashboardApi = {
  getStats: () => api.get('/api/dashboard/stats'),
  getRecentActivity: () => api.get('/api/dashboard/activity'),
  getAlerts: () => api.get('/api/dashboard/alerts'),
};
