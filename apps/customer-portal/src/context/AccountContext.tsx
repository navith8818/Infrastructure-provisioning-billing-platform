// apps/customer-portal/src/context/AccountContext.tsx
'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type {
  CustomerProfileResponse,
  NotificationItem,
  UserProfile,
} from '@/types/account';
import { fetchCustomerProfile } from '@/lib/profile-api';

const EMPTY_PROFILE: UserProfile = {
  id: '',
  name: '',
  email: '',
  role: 'Customer',
  initials: '',
  memberSince: '',
  emailVerified: false,
};

function computeInitials(fullName: string, email: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length > 1) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  if (parts.length === 1 && parts[0].length > 0) {
    return parts[0][0].toUpperCase();
  }
  return (email[0] || 'C').toUpperCase();
}

function toHeaderProfile(data: CustomerProfileResponse): UserProfile {
  const fullName =
    `${data.account.firstName || ''} ${data.account.lastName || ''}`.trim() ||
    data.account.email.split('@')[0];

  const memberSince = data.account.createdAt
    ? new Date(data.account.createdAt).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      })
    : '';

  return {
    id: data.account.id,
    name: fullName,
    email: data.account.email,
    role: data.account.role === 'CUSTOMER' ? 'Customer Account' : data.account.role,
    initials: computeInitials(fullName, data.account.email),
    memberSince,
    emailVerified: data.account.emailVerified,
  };
}

interface AccountContextType {
  profile: UserProfile;
  customerProfile: CustomerProfileResponse | null;
  profileLoading: boolean;
  profileError: string | null;
  refreshProfile: () => Promise<void>;
  applyProfileResponse: (data: CustomerProfileResponse) => void;
  notifications: NotificationItem[];
  unreadCount: number;
  markNotificationAsRead: (id: string) => void;
  markAllNotificationsAsRead: () => void;
  deleteNotification: (id: string) => void;
  clearAllNotifications: () => void;
  addNotification: (item: Omit<NotificationItem, 'id'>) => void;
}

const AccountContext = createContext<AccountContextType | undefined>(undefined);

export const AccountProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [profile, setProfile] = useState<UserProfile>(EMPTY_PROFILE);
  const [customerProfile, setCustomerProfile] =
    useState<CustomerProfileResponse | null>(null);
  const [profileLoading, setProfileLoading] = useState<boolean>(true);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const applyProfileResponse = useCallback((data: CustomerProfileResponse) => {
    setCustomerProfile(data);
    const headerSummary = toHeaderProfile(data);
    setProfile(headerSummary);
    setProfileError(null);

    if (typeof window !== 'undefined') {
      localStorage.setItem('ss_user_name', headerSummary.name);
      localStorage.setItem('ss_user_email', headerSummary.email);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    setProfileLoading(true);
    setProfileError(null);
    try {
      const data = await fetchCustomerProfile();
      applyProfileResponse(data);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to load customer profile.';
      setProfileError(message);
    } finally {
      setProfileLoading(false);
    }
  }, [applyProfileResponse]);

  useEffect(() => {
    let active = true;

    // Fast non-sensitive display cache for navbar while live DB request loads
    if (typeof window !== 'undefined') {
      const cachedName = localStorage.getItem('ss_user_name');
      const cachedEmail = localStorage.getItem('ss_user_email');
      if (cachedName && cachedEmail) {
        setProfile((prev) => ({
          ...prev,
          name: cachedName,
          email: cachedEmail,
          initials: computeInitials(cachedName, cachedEmail),
        }));
      }

      const savedNotifs = localStorage.getItem('ss_user_notifications');
      if (savedNotifs) {
        try {
          const parsed = JSON.parse(savedNotifs);
          if (Array.isArray(parsed)) {
            setNotifications(parsed);
          }
        } catch {
          // Ignore malformed local storage
        }
      }
    }

    (async () => {
      try {
        const data = await fetchCustomerProfile();
        if (!active) return;
        applyProfileResponse(data);
      } catch (err) {
        if (!active) return;
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to load customer profile.';
        setProfileError(message);
      } finally {
        if (active) {
          setProfileLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [applyProfileResponse]);

  const unreadCount = useMemo(() => {
    return notifications.filter((n) => !n.read).length;
  }, [notifications]);

  const markNotificationAsRead = useCallback((id: string) => {
    setNotifications((prev) => {
      const updated = prev.map((n) =>
        n.id === id ? { ...n, read: true } : n,
      );
      if (typeof window !== 'undefined') {
        localStorage.setItem('ss_user_notifications', JSON.stringify(updated));
      }
      return updated;
    });
  }, []);

  const markAllNotificationsAsRead = useCallback(() => {
    setNotifications((prev) => {
      const updated = prev.map((n) => ({ ...n, read: true }));
      if (typeof window !== 'undefined') {
        localStorage.setItem('ss_user_notifications', JSON.stringify(updated));
      }
      return updated;
    });
  }, []);

  const deleteNotification = useCallback((id: string) => {
    setNotifications((prev) => {
      const updated = prev.filter((n) => n.id !== id);
      if (typeof window !== 'undefined') {
        localStorage.setItem('ss_user_notifications', JSON.stringify(updated));
      }
      return updated;
    });
  }, []);

  const clearAllNotifications = useCallback(() => {
    setNotifications([]);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('ss_user_notifications');
    }
  }, []);

  const addNotification = useCallback((item: Omit<NotificationItem, 'id'>) => {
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
  }, []);

  return (
    <AccountContext.Provider
      value={{
        profile,
        customerProfile,
        profileLoading,
        profileError,
        refreshProfile,
        applyProfileResponse,
        notifications,
        unreadCount,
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