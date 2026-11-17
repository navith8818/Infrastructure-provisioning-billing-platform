// apps/customer-portal/src/context/AccountContext.tsx
'use client';

import React, { createContext, useContext, useState, useMemo } from 'react';
import { NotificationItem, UserProfile, SSHKey, ActiveSession } from '@/types/account';

const DEFAULT_PROFILE: UserProfile = {
  id: 'usr_alex_jayawardena',
  name: 'Alex Jayawardena',
  email: 'alex.j@gmail.com',
  phone: '+94 77 123 4567',
  company: 'Fresh Kitchen Media S.A.',
  role: 'Account Owner',
  initials: 'AJ',
  timezone: 'Asia/Colombo (UTC+5:30)',
  language: 'English (US)',
  memberSince: 'January 2026',
  twoFactorEnabled: true,
  emailDigest: true,
  securityAlerts: true,
  billingAlerts: true,
  sshKeys: [
    {
      id: 'ssh_01',
      name: 'MacBook Pro M3 (Work)',
      fingerprint: 'SHA256:7bX9q...K8v3',
      addedDate: 'Jan 13, 2026',
    },
  ],
  activeSessions: [
    {
      id: 'sess_01',
      device: 'Desktop Mac',
      browser: 'Chrome 122.0',
      ip: '198.51.100.42',
      location: 'Colombo, Sri Lanka',
      lastActive: 'Just now',
      isCurrent: true,
    },
  ],
};

const DEFAULT_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'notif_01',
    title: 'Automated Snapshot Complete',
    description: 'Daily backup snapshot for freshkitchen.io completed successfully (2.1 GB).',
    timestamp: '15m ago',
    type: 'backup',
    read: false,
  },
  {
    id: 'notif_02',
    title: 'SSL Auto-Renewed',
    description: "Let's Encrypt Wildcard certificate renewed for craftsalad.dev.",
    timestamp: '2h ago',
    type: 'security',
    read: false,
  },
];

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
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [notifications, setNotifications] = useState<NotificationItem[]>(DEFAULT_NOTIFICATIONS);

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
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  };

  const markAllNotificationsAsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const deleteNotification = (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const clearAllNotifications = () => {
    setNotifications([]);
  };

  const addNotification = (item: Omit<NotificationItem, 'id'>) => {
    const newItem: NotificationItem = {
      ...item,
      id: `notif_${Date.now()}`,
    };
    setNotifications((prev) => [newItem, ...prev]);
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