import axios, { AxiosError } from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: { 'Content-Type': 'application/json' }
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('crs_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export function errorMessage(error: unknown): string {
  const axiosError = error as AxiosError<{ error?: { message?: string; details?: unknown } }>;
  if (!axiosError.response) {
    return 'Cannot reach the server. Make sure the backend is running (npm run dev:backend).';
  }
  return axiosError.response.data?.error?.message || axiosError.message || 'Unexpected error';
}

export default api;
