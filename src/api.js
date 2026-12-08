import axios from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api';

const api = axios.create({
  baseURL,
});

// Attach bearer token to requests
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('sitemaster_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

let pendingRefresh;

// Response interceptor to handle token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (
      error.response &&
      error.response.status === 401 &&
      originalRequest &&
      originalRequest.url !== '/auth/login' &&
      !originalRequest._retry
    ) {
      originalRequest._retry = true;
      const refreshToken = localStorage.getItem('sitemaster_refresh_token');
      if (refreshToken) {
        try {
          if (!pendingRefresh) {
            pendingRefresh = axios.post(baseURL + '/auth/refresh', { refreshToken })
              .then(({ data }) => {
                if (localStorage.getItem('sitemaster_refresh_token') !== refreshToken) return;
                localStorage.setItem('sitemaster_token', data.token);
                localStorage.setItem('sitemaster_refresh_token', data.refreshToken);
              }).finally(() => {
                pendingRefresh = undefined;
              });
          }
          await pendingRefresh;
          return api(originalRequest);
        } catch {
          if (localStorage.getItem('sitemaster_refresh_token') !== refreshToken) throw error;
          localStorage.removeItem('sitemaster_token');
          localStorage.removeItem('sitemaster_refresh_token');
          localStorage.removeItem('sitemaster_user');
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;
