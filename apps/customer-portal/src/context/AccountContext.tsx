// apps/customer-portal/src/context/AccountContext.tsx
'use client';

import React, { createContext, useContext, useState, useMemo, useEffect } from 'react';
import { NotificationItem, UserProfile, SSHKey, ActiveSession } from '@/types/account';
import { fetchCurrentUser } from '@/lib/api';

const EMPTY_PROFILE: UserProfile = {
  id: '',
  name: '',
  email: '',
  phone: '',
  company: '',
  role: 'Customer',
  initials: '',
  timezone: typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'UTC',
  language: 'English (US)',
  memberSince: '',
  twoFactorEnabled: false,
  emailDigest: false,
  securityAlerts: true,
  billingAlerts: true,
  sshKeys: [],
  activeSessions: [],
};

interface AccountContextType {
  profile: UserProfile;
  notifications: NotificationItem[];
  unreadCount: number;
  updateProfile: (updates: Partial<UserProfile>) => void;
  toggle2FA: () => boolean;
  toggleEmailDigest: () => boolean;
  toggleSecurityAlerts: () => boolean;
  toggleBillingAlerts: () => boolean;
  addSSHKey: (name: string, keyString: string) => void;
  deleteSSHKey: (id: string) => void;
  revokeSession: (id: string) => void;
  revokeAllOtherSessions: () => void;
  markNotificationAsRead: (id: string) => void;
  markAllNotificationsAsRead: () => void;
  deleteNotification: (id: string) => void;
  clearAllNotifications: () => void;
  addNotification: (item: Omit<NotificationItem, 'id'>) => void;
}

const AccountContext = createContext<AccountContextType | undefined>(undefined);

export const AccountProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [profile, setProfile] = useState<UserProfile>(EMPTY_PROFILE);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  // 1. Fetch real customer profile and real notifications on mount
  useEffect(() => {
    async function loadAccountData() {
      // Fast check from local storage to prevent UI flash
      if (typeof window !== 'undefined') {
        const cachedName = localStorage.getItem('ss_user_name');
        const cachedEmail = localStorage.getItem('ss_user_email');
        if (cachedName) {
          const parts = cachedName.trim().split(' ').filter(Boolean);
          const initials =
            parts.length > 1
              ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
              : (parts[0]?.[0] || 'U').toUpperCase();

          setProfile((prev) => ({
            ...prev,
            name: cachedName,
            email: cachedEmail || prev.email,
            initials,
          }));
        }

        // Load real saved notifications if any exist
        const savedNotifs = localStorage.getItem('ss_user_notifications');
        if (savedNotifs) {
          try {
            setNotifications(JSON.parse(savedNotifs));
          } catch {
            // Ignore parse errors
          }
        }
      }

      // Query live authenticated user from backend /auth/me
      const user = await fetchCurrentUser();
      if (user) {
        const fullName =
          `${user.firstName || ''} ${user.lastName || ''}`.trim() ||
          user.email.split('@')[0];

        const parts = fullName.split(' ').filter(Boolean);
        const initials =
          parts.length > 1
            ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
            : (parts[0]?.[0] || 'U').toUpperCase();

        const memberSince = user.createdAt
          ? new Date(user.createdAt).toLocaleDateString('en-US', {
              month: 'long',
              year: 'numeric',
            })
          : '2026';

        const currentSession: ActiveSession = {
          id: `sess_${Date.now()}`,
          device: typeof navigator !== 'undefined' && navigator.userAgent.includes('Mac') ? 'Mac' : 'Desktop / PC',
          browser: 'Current Browser',
          ip: 'Client Session',
          location: 'Active',
          lastActive: 'Just now',
          isCurrent: true,
        };

        setProfile((prev) => ({
          ...prev,
          id: user.id,
          name: fullName,
          email: user.email,
          initials,
          memberSince,
          role: user.role === 'CUSTOMER' ? 'Customer Account' : user.role,
          activeSessions: [currentSession],
        }));

        if (typeof window !== 'undefined') {
          localStorage.setItem('ss_user_name', fullName);
          localStorage.setItem('ss_user_email', user.email);
        }
      }
    }

    loadAccountData();
  }, []);

  const unreadCount = useMemo(() => {
    return notifications.filter((n) => !n.read).length;
  }, [notifications]);

  const updateProfile = (updates: Partial<UserProfile>) => {
    setProfile((prev) => ({
      ...prev,
      ...updates,
    }));
  };

  const toggle2FA = () => {
    let nextState = false;
    setProfile((prev) => {
      nextState = !prev.twoFactorEnabled;
      return { ...prev, twoFactorEnabled: nextState };
    });
    return nextState;
  };

  const toggleEmailDigest = () => {
    let nextState = false;
    setProfile((prev) => {
      nextState = !prev.emailDigest;
      return { ...prev, emailDigest: nextState };
    });
    return nextState;
  };

  const toggleSecurityAlerts = () => {
    let nextState = false;
    setProfile((prev) => {
      nextState = !prev.securityAlerts;
      return { ...prev, securityAlerts: nextState };
    });
    return nextState;
  };

  const toggleBillingAlerts = () => {
    let nextState = false;
    setProfile((prev) => {
      nextState = !prev.billingAlerts;
      return { ...prev, billingAlerts: nextState };
    });
    return nextState;
  };

  const addSSHKey = (name: string, keyString: string) => {
    const newKey: SSHKey = {
      id: `ssh_${Date.now()}`,
      name,
      fingerprint: `SHA256:${keyString.slice(0, 8)}...${keyString.slice(-6)}`,
      addedDate: 'Just now',
    };
    setProfile((prev) => ({
      ...prev,
      sshKeys: [newKey, ...prev.sshKeys],
    }));
  };

  const deleteSSHKey = (id: string) => {
    setProfile((prev) => ({
      ...prev,
      sshKeys: prev.sshKeys.filter((k) => k.id !== id),
    }));
  };

  const revokeSession = (id: string) => {
    setProfile((prev) => ({
      ...prev,
      activeSessions: prev.activeSessions.filter((s) => s.id !== id),
    }));
  };

  const revokeAllOtherSessions = () => {
    setProfile((prev) => ({
      ...prev,
      activeSessions: prev.activeSessions.filter((s) => s.isCurrent),
    }));
  };

  const markNotificationAsRead = (id: string) => {
    setNotifications((prev) => {
      const updated = prev.map((n) => (n.id === id ? { ...n, read: true } : n));
      if (typeof window !== 'undefined') {
        localStorage.setItem('ss_user_notifications', JSON.stringify(updated));
      }
      return updated;
    });
  };

  const markAllNotificationsAsRead = () => {
    setNotifications((prev) => {
      const updated = prev.map((n) => ({ ...n, read: true }));
      if (typeof window !== 'undefined') {
        localStorage.setItem('ss_user_notifications', JSON.stringify(updated));
      }
      return updated;
    });
  };

  const deleteNotification = (id: string) => {
    setNotifications((prev) => {
      const updated = prev.filter((n) => n.id !== id);
      if (typeof window !== 'undefined') {
        localStorage.setItem('ss_user_notifications', JSON.stringify(updated));
      }
      return updated;
    });
  };

  const clearAllNotifications = () => {
    setNotifications([]);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('ss_user_notifications');
    }
  };

  const addNotification = (item: Omit<NotificationItem, 'id'>) => {
    const newItem: NotificationItem = {
      ...item,
      id: `notif_${Date.now()}`,
    };
    setNotifications((prev) => {
      const updated = [newItem, ...prev];
      if (typeof window !== 'undefined') {
        localStorage.setItem('ss_user_notifications', JSON.stringify(updated));
      }
      return updated;
    });
  };

  return (
    <AccountContext.Provider
      value={{
        profile,
        notifications,
        unreadCount,
        updateProfile,
        toggle2FA,
        toggleEmailDigest,
        toggleSecurityAlerts,
        toggleBillingAlerts,
        addSSHKey,
        deleteSSHKey,
        revokeSession,
        revokeAllOtherSessions,
        markNotificationAsRead,
        markAllNotificationsAsRead,
        deleteNotification,
        clearAllNotifications,
        addNotification,
      }}
    >
      {children}
    </AccountContext.Provider>
  );
};

export const useAccount = (): AccountContextType => {
  const context = useContext(AccountContext);
  if (!context) {
    throw new Error('useAccount must be used within an AccountProvider');
  }
  return context;
};