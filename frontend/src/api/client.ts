import axios, { AxiosError } from 'axios';

export const TOKEN_STORAGE_KEY = 'event_booking_token';
export const USER_STORAGE_KEY = 'event_booking_user';

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

interface ApiErrorPayload {
  message?: string;
  details?: Array<{ path?: string; message?: string }>;
}

export function extractErrorMessage(error: unknown, fallback = 'Something went wrong'): string {
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<ApiErrorPayload>;
    const data = axiosErr.response?.data;
    if (data?.details && data.details.length > 0) {
      return data.details.map((d) => d.message).filter(Boolean).join(', ') || data.message || fallback;
    }
    if (data?.message) {
      return data.message;
    }
  }
  if (error instanceof Error) {
    return error.message;
  }
  return fallback;
}
