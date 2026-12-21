// apps/admin-portal/src/context/AdminAuthContext.tsx
'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  StaffRole,
  StaffUser,
  loginAdmin,
  refreshAdminToken,
  getAdminProfile,
  logoutAdmin,
} from '@/lib/auth-api';
import { setApiAccessToken } from '@/lib/api';

interface AdminAuthContextType {
  user: StaffUser | null;
  role: StaffRole | null;
  permissions: string[];
  accessToken: string | null;
  isLoading: boolean;
  hasRole: (...roles: StaffRole[]) => boolean;
  hasPermission: (...required: string[]) => boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextType>({
  user: null,
  role: null,
  permissions: [],
  accessToken: null,
  isLoading: true,
  hasRole: () => false,
  hasPermission: () => false,
  login: async () => {},
  logout: async () => {},
});

export const AdminAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<StaffUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  const updateSession = useCallback((token: string | null, staffUser: StaffUser | null) => {
    setAccessToken(token);
    setUser(staffUser);
    setApiAccessToken(token);
  }, []);

  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        const token = await refreshAdminToken();
        if (!token) {
          if (isMounted) setIsLoading(false);
          return;
        }
        const profile = await getAdminProfile(token);
        if (isMounted) updateSession(token, profile);
      } catch {
        if (isMounted) updateSession(null, null);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, [updateSession]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await loginAdmin(email, password);
      updateSession(res.accessToken, res.user);
      router.push('/');
    },
    [router, updateSession],
  );

  const logout = useCallback(async () => {
    await logoutAdmin();
    updateSession(null, null);
    router.push('/login');
  }, [router, updateSession]);

  const hasRole = useCallback(
    (...roles: StaffRole[]) => Boolean(user && roles.includes(user.role)),
    [user],
  );

  const hasPermission = useCallback(
    (...required: string[]) => {
      if (!user) return false;
      if (user.role === 'ADMIN') return true;
      const perms = user.permissions || [];
      return required.every((p) => perms.includes(p));
    },
    [user],
  );

  return (
    <AdminAuthContext.Provider
      value={{
        user,
        role: user?.role ?? null,
        permissions: user?.permissions ?? [],
        accessToken,
        isLoading,
        hasRole,
        hasPermission,
        login,
        logout,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
};

export const useAdminAuth = () => useContext(AdminAuthContext);
export const useAuth = useAdminAuth;