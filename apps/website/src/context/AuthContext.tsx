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
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function initAuth() {
      try {
        const token = await refreshAccessToken();
        if (!isMounted) return;

        if (token) {
          setAccessToken(token);
          // Unblock the page immediately once token status is verified
          setIsLoading(false);

          // Fetch profile asynchronously in the background (no UI blocking)
          getCurrentUser(token).then((profile) => {
            if (isMounted && profile) setUser(profile);
          });
        } else {
          setIsLoading(false);
        }
      } catch {
        if (isMounted) setIsLoading(false);
      }
    }

    initAuth();

    return () => {
      isMounted = false;
    };
  }, []);

  const logout = async () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('ss_user_name');
    }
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