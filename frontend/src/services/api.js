import axios from 'axios';

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api',
  withCredentials: true,
  timeout: 10000,
});

export const fetchSystemHealth = async () => {
  const response = await apiClient.get('/health');
  return response.data;
};

export const fetchPlatformMeta = async () => {
  const response = await apiClient.get('/meta');
  return response.data;
};
