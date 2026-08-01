import axios from 'axios';

const API = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api'
});

API.interceptors.request.use((config) => {
  const token = localStorage.getItem('invigilo_token') || localStorage.getItem('examshield_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  // Session lock identifier
  let sessionId = sessionStorage.getItem('invigilo_session_id') || sessionStorage.getItem('examshield_session_id');
  if (!sessionId) {
    sessionId = `SESS-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`;
    sessionStorage.setItem('invigilo_session_id', sessionId);
  }
  config.headers['x-session-id'] = sessionId;

  return config;
});

export default API;
