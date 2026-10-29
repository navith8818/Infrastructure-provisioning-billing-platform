'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { refreshAccessToken } from '@/lib/auth-api';

interface AuthContextType {
  accessToken: string | null;
  setAccessToken: (token: string | null) => void;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType>({
  accessToken: null,
  setAccessToken: () => {},
  isLoading: true,
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Stored ONLY in memory (state)
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // On initial page load or reload, silently fetch a new access token using the HttpOnly cookie
  useEffect(() => {
    let isMounted = true;

    async function initAuth() {
      const token = await refreshAccessToken();
      if (isMounted) {
        setAccessToken(token);
        setIsLoading(false);
      }
    }

    initAuth();

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <AuthContext.Provider value={{ accessToken, setAccessToken, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);