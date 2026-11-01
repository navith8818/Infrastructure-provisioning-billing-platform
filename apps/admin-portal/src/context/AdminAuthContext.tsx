'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  StaffUser,
  loginAdmin,
  refreshAdminToken,
  getAdminProfile,
  logoutAdmin,
} from '@/lib/auth-api';
import { setApiAccessToken } from '@/lib/api';

interface AdminAuthContextType {
  user: StaffUser | null;
  accessToken: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextType>({
  user: null,
  accessToken: null,
  isLoading: true,
  login: async () => {},
  logout: async () => {},
});

export const AdminAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {

    const [user, setUser] = useState<StaffUser | null>(null);
    const [accessToken, setAccessToken] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const router = useRouter();

    // Helper to sync token in memory
    const updateSession = (token: string | null, staffUser: StaffUser | null) => {
        setAccessToken(token);
        setUser(staffUser);
        setApiAccessToken(token);
    };

    // On page load or tab refresh, restore session using HttpOnly adminRefreshToken cookie
    useEffect(() => {
        let isMounted = true;

        async function initSession() {
        try {
            const token = await refreshAdminToken();
            if (!token) {
                if (isMounted) setIsLoading(false);
                return;
            }
            const profile = await getAdminProfile(token);

            if (isMounted) {
                updateSession(token, profile);
            }

        } catch {
            updateSession(null, null);
        } finally {
            if (isMounted) setIsLoading(false);
        }
        }
        initSession();
        return () => {
            isMounted = false;
        };
    }, []);

    const login = useCallback(
        async (email: string, password: string) => {

        // 1. Authenticate with backend: server validates role !== CUSTOMER
        const res = await loginAdmin(email, password);

        // 2. Set in-memory session
        updateSession(res.accessToken, res.user);

        // 3. Navigate to dashboard
        router.push('/');
        },
        [router]
    );

    const logout = useCallback(async () => {
        await logoutAdmin();
        updateSession(null, null);
        router.push('/login');
    }, [router]);

    return (
    <AdminAuthContext.Provider
      value={{
        user,
        accessToken,
        isLoading,
        login,
        logout,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );

}

export const useAdminAuth = () => useContext(AdminAuthContext);