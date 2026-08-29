import axios from 'axios';

const BACKEND_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export const api = axios.create({
  baseURL: BACKEND_URL,
  withCredentials: true, // Send cookies automatically
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach JWT token from localStorage if available
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);
export const getSlackStatus = async () => {
  const res = await api.get('/api/slack/status');
  return res.data;
};

export const connectSlack = () => {
  window.location.href = `${BACKEND_URL}/api/slack/connect`;
};

export const disconnectSlack = async () => {
  const res = await api.post('/api/slack/disconnect');
  return res.data;
};

export default api;
