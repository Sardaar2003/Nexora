import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

export const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('nexora_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response) => {
    return response.data;
  },
  (error) => {
    const message = error.response?.data?.error?.message || error.message || 'An unexpected error occurred';
    const code = error.response?.data?.error?.code || 'UNKNOWN_ERROR';
    const fields = error.response?.data?.error?.fields;
    const status = error.response?.status;

    // Instantly evict user if session is 401 (Expired/Superseded) or 403 (Account Disabled / Pending Approval)
    if (status === 401 || code === 'ACCOUNT_DISABLED' || code === 'PENDING_APPROVAL') {
      localStorage.removeItem('nexora_token');
      localStorage.removeItem('nexora_user');

      // Save exact message to display on login page
      sessionStorage.setItem(
        'nexora_session_expired',
        message || 'Your account has been disabled. Please contact administrator.'
      );

      // Do not redirect if user is already on public routes
      const path = window.location.pathname;
      if (path !== '/login' && path !== '/register') {
        window.location.href = '/login';
      }
    }

    return Promise.reject({
      message,
      code,
      fields,
      status,
    });
  }
);
