'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { refreshAccessToken, getCurrentUser, logoutUser, UserProfile } from '@/lib/auth-api';

interface AuthContextType {
  user: UserProfile | null;
  accessToken: string | null;
  setAccessToken: (token: string | null) => void;
  setUser: (user: UserProfile | null) => void;
  logout: () => Promise<void>;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  accessToken: null,
  setAccessToken: () => {},
  setUser: () => {},
  logout: async () => {},
  isLoading: true,
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Stored ONLY in memory (state)
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // On initial page load or reload, silently fetch a new access token using the HttpOnly cookie
  useEffect(() => {
    let isMounted = true;

    async function initAuth() {
      const token = await refreshAccessToken();

      if (!isMounted) return;

      if (token) {
        setAccessToken(token);
        const profile = await getCurrentUser(token);
        if (isMounted) setUser(profile);
      }
      setIsLoading(false);
    }

    initAuth();

    return () => {
      isMounted = false;
    };
  }, []);

  const logout = async () => {
    await logoutUser();
    setAccessToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, accessToken, setAccessToken, setUser, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);