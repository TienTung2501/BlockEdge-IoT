import axios from 'axios';
import * as SecureStore from 'expo-secure-store';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000';

const api = axios.create({
  baseURL: API_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor
api.interceptors.request.use(
  async (config) => {
    const token = await SecureStore.getItemAsync('iot_edge_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Token expired, redirect to login
      await SecureStore.deleteItemAsync('iot_edge_token');
      await SecureStore.deleteItemAsync('iot_edge_refresh');
      await SecureStore.deleteItemAsync('iot_edge_user');
    }
    return Promise.reject(error);
  }
);

export default api;

// API endpoints
export const deviceApi = {
  getAll: () => api.get('/api/devices'),
  getById: (id: string) => api.get(`/api/devices/${id}`),
  getData: (id: string) => api.get(`/api/devices/${id}/data`),
  sendCommand: (id: string, command: string, params: unknown) =>
    api.post(`/api/devices/${id}/commands`, { command, params }),
};

export const dashboardApi = {
  getStats: () => api.get('/api/dashboard/stats'),
};
