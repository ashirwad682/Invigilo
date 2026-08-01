import React, { createContext, useState, useEffect } from 'react';
import API from '../services/api';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    const token = localStorage.getItem('invigilo_token') || localStorage.getItem('examshield_token');
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const res = await API.get('/auth/me');
      setUser(res.data.user);
    } catch (error) {
      console.error('[Auth Restore Error]', error);
      localStorage.removeItem('invigilo_token');
      localStorage.removeItem('examshield_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const login = async (email, password) => {
    const res = await API.post('/auth/login', { email, password });
    const { token, user } = res.data;
    localStorage.setItem('invigilo_token', token);
    setUser(user);
    return user;
  };

  const adminLogin = async (adminKey, masterPassword = null, totpCode = null) => {
    const res = await API.post('/auth/admin-login', { adminKey, masterPassword, totpCode });
    const { token, user } = res.data;
    localStorage.setItem('invigilo_token', token);
    setUser(user);
    return user;
  };

  const registerStudent = async (data) => {
    const res = await API.post('/auth/student-register', data);
    const { token, user } = res.data;
    localStorage.setItem('invigilo_token', token);
    setUser(user);
    return user;
  };

  const logout = () => {
    localStorage.removeItem('invigilo_token');
    localStorage.removeItem('examshield_token');
    sessionStorage.removeItem('invigilo_session_id');
    sessionStorage.removeItem('examshield_session_id');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{
      user,
      role: user ? user.role : null,
      loading,
      login,
      adminLogin,
      registerStudent,
      logout
    }}>
      {children}
    </AuthContext.Provider>
  );
};
