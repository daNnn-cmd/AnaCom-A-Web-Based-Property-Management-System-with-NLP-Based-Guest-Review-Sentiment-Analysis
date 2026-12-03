import React, { createContext, useContext, useState } from 'react';
import { loginUser, registerUser, logoutUser, googleLogin } from '../api/anacomApi';

const AuthContext = createContext(undefined);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    // Session-only storage: automatically logged out when closing Chrome tab/browser/system
    const sessionUser = sessionStorage.getItem('anacom_user');
    if (sessionUser) {
      try {
        return JSON.parse(sessionUser);
      } catch {
        sessionStorage.removeItem('anacom_user');
      }
    }
    // Purge legacy persistent localStorage
    localStorage.removeItem('anacom_user');
    localStorage.removeItem('anacom_token');
    return null;
  });

  const login = async (email, password) => {
    const userData = await loginUser({ email, password });
    // If server says 2FA is required, do NOT persist the session yet —
    // the Login page will show TotpLoginModal and call totpValidate,
    // which returns a full JWT that gets stored separately.
    if (userData.requiresTwoFactor) {
      return userData; // bubble up to Login.jsx for TOTP modal
    }
    // Normal login (no 2FA, or 2FA not enabled)
    if (userData.token) {
      sessionStorage.setItem('anacom_token', userData.token);
    }
    setUser(userData);
    sessionStorage.setItem('anacom_user', JSON.stringify(userData));
    localStorage.removeItem('anacom_user');
    localStorage.removeItem('anacom_token');
    return userData;
  };

  const register = async (fullName, email, password, confirmPassword) => {
    const userData = await registerUser({ fullName, email, password, confirmPassword });
    if (userData.token) {
      sessionStorage.setItem('anacom_token', userData.token);
    }
    setUser(userData);
    sessionStorage.setItem('anacom_user', JSON.stringify(userData));
    localStorage.removeItem('anacom_user');
    localStorage.removeItem('anacom_token');
    return userData;
  };

  const loginWithGoogle = async (googlePayload) => {
    const userData = await googleLogin(googlePayload);
    if (userData.token) {
      sessionStorage.setItem('anacom_token', userData.token);
    }
    setUser(userData);
    sessionStorage.setItem('anacom_user', JSON.stringify(userData));
    localStorage.removeItem('anacom_user');
    localStorage.removeItem('anacom_token');
    return userData;
  };

  const logout = async () => {
    try {
      await logoutUser();
    } catch {
      // Ignore network errors on logout
    } finally {
      setUser(null);
      sessionStorage.removeItem('anacom_user');
      sessionStorage.removeItem('anacom_token');
      localStorage.removeItem('anacom_user');
      localStorage.removeItem('anacom_token');
    }
  };

  const getToken = () => sessionStorage.getItem('anacom_token') || localStorage.getItem('anacom_token');

  const updateUser = (updatedData) => {
    setUser(prev => {
      const merged = { ...prev, ...updatedData };
      sessionStorage.setItem('anacom_user', JSON.stringify(merged));
      return merged;
    });
  };

  return (
    <AuthContext.Provider value={{ user, login, register, loginWithGoogle, logout, getToken, updateUser, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
