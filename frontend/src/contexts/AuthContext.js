import React, { createContext, useContext, useState, useEffect } from 'react';
import { auth } from '../firebase/config';
import { onAuthStateChanged } from 'firebase/auth';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [accessToken, setAccessToken] = useState(null);
  const [user, setUser] = useState(null);

  useEffect(() => {
    // Load access token from localStorage on mount
    const storedToken = localStorage.getItem('googleAccessToken');
    if (storedToken) {
      setAccessToken(storedToken);
    }

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      // Clear token if user signs out
      if (!currentUser) {
        setAccessToken(null);
        localStorage.removeItem('googleAccessToken');
      }
    });

    return () => unsubscribe();
  }, []);

  const setToken = (token) => {
    setAccessToken(token);
    localStorage.setItem('googleAccessToken', token);
  };

  const clearToken = () => {
    setAccessToken(null);
    localStorage.removeItem('googleAccessToken');
  };

  const value = {
    user,
    accessToken,
    setToken,
    clearToken
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

