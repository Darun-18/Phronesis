import axios from 'axios';

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api',
  withCredentials: true,
  timeout: 120000,
});

export const getErrorMessage = (err, fallback = 'Something went wrong') =>
  err?.response?.data?.error?.message || err?.message || fallback;

export const fetchSystemHealth = async () => (await apiClient.get('/health')).data;
export const fetchPlatformMeta = async () => (await apiClient.get('/meta')).data;
