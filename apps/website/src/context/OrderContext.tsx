'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  BillingCycle,
  HostingProduct,
  OrderState,
  DomainItem,
  EmailPlan,
} from '@/types/order';

interface OrderContextType {
  order: OrderState;
  isHydrated: boolean;
  selectPlan: (plan: HostingProduct, billingCycle?: BillingCycle) => void;
  setBillingCycle: (cycle: BillingCycle) => void;
  setSetupMode: (mode: 'new' | 'migrate') => void;
  setMigrationDetails: (details: Partial<OrderState['migrationDetails']>) => void;
  addDomain: (domain: DomainItem) => void;
  removeDomain: (domainName: string) => void;
  clearDomains: () => void;
  setEmailPlan: (emailPlan: EmailPlan | null) => void;
  toggleAutoBackup: () => void;
  setPromoCode: (promoCode: string) => void;
  setLastValidatedTotal: (total: number | null) => void;
  setActiveOrderId: (orderId: string | null) => void;
  clearCart: () => void;
  restoreCart: () => void;
  resetAfterConfirmation: () => void;
}

const STORAGE_KEY = 'server_salad_order';

const DEFAULT_PLAN: HostingProduct = {
  id: 'web',
  name: 'Shared Web Hosting',
  tagline: 'High-Speed cPanel Shared Hosting',
  type: 'SHARED',
  priceMonthlyLkr: 458,
  priceRenewalUsd: 2.99,
  cpu: '2x CPU Performance',
  storage: '50 GB SSD Cloud storage',
  domainsAllowed: 5,
  trial: true,
  features: [],
};

const INITIAL_ORDER: OrderState = {
  plan: DEFAULT_PLAN,
  billingCycle: 'monthly',
  setupMode: 'new',
  migrationDetails: { sourceUrl: '', cpanelUser: '', notes: '' },
  domains: [],
  selectedEmailPlan: null,
  includeAutoBackup: true,
  promoCode: '',
  cartCleared: false,
  lastValidatedTotal: null,
  activeOrderId: null,
};

const OrderContext = createContext<OrderContextType | undefined>(undefined);

export function OrderProvider({ children }: { children: React.ReactNode }) {
  const [order, setOrder] = useState<OrderState>(INITIAL_ORDER);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<OrderState>;
        setOrder({
          ...INITIAL_ORDER,
          ...parsed,
          plan: parsed.plan ?? DEFAULT_PLAN,
          billingCycle: parsed.billingCycle === 'annual' ? 'annual' : 'monthly',
          migrationDetails: {
            ...INITIAL_ORDER.migrationDetails,
            ...(parsed.migrationDetails ?? {}),
          },
          domains: Array.isArray(parsed.domains) ? parsed.domains : [],
        });
      }
    } catch {
      // Ignore malformed cached cart state
    } finally {
      setIsHydrated(true);
    }
  }, []);

  const persist = useCallback((updater: (prev: OrderState) => OrderState) => {
    setOrder((prev) => {
      const updated = updater(prev);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Ignore storage quota errors
      }
      return updated;
    });
  }, []);

  const selectPlan = useCallback(
    (plan: HostingProduct, billingCycle?: BillingCycle) => {
      persist((prev) => ({
        ...prev,
        plan,
        billingCycle: billingCycle ?? prev.billingCycle ?? 'monthly',
        domains: [],
        selectedEmailPlan: null,
        cartCleared: false,
        lastValidatedTotal: null,
        activeOrderId: null,
      }));
    },
    [persist],
  );

  const setBillingCycle = useCallback(
    (billingCycle: BillingCycle) => {
      persist((prev) => ({
        ...prev,
        billingCycle,
        lastValidatedTotal: null,
        activeOrderId: null,
      }));
    },
    [persist],
  );

  const setSetupMode = useCallback(
    (setupMode: 'new' | 'migrate') => {
      persist((prev) => ({ ...prev, setupMode, cartCleared: false }));
    },
    [persist],
  );

  const setMigrationDetails = useCallback(
    (details: Partial<OrderState['migrationDetails']>) => {
      persist((prev) => ({
        ...prev,
        migrationDetails: { ...prev.migrationDetails, ...details },
        cartCleared: false,
      }));
    },
    [persist],
  );

  const addDomain = useCallback(
    (domain: DomainItem) => {
      persist((prev) => {
        if (prev.domains.some((d) => d.name === domain.name)) return prev;
        return {
          ...prev,
          domains: [...prev.domains, domain],
          cartCleared: false,
          lastValidatedTotal: null,
          activeOrderId: null,
        };
      });
    },
    [persist],
  );

  const removeDomain = useCallback(
    (domainName: string) => {
      persist((prev) => {
        const updatedDomains = prev.domains.filter((d) => d.name !== domainName);
        let updatedEmail = prev.selectedEmailPlan;
        if (updatedEmail?.assignedDomain === domainName) {
          updatedEmail = {
            ...updatedEmail,
            assignedDomain: updatedDomains[0]?.name || null,
          };
        }
        return {
          ...prev,
          domains: updatedDomains,
          selectedEmailPlan: updatedEmail,
          lastValidatedTotal: null,
          activeOrderId: null,
        };
      });
    },
    [persist],
  );

  const clearDomains = useCallback(() => {
    persist((prev) => ({
      ...prev,
      domains: [],
      selectedEmailPlan: null,
      lastValidatedTotal: null,
      activeOrderId: null,
    }));
  }, [persist]);

  const setEmailPlan = useCallback(
    (selectedEmailPlan: EmailPlan | null) => {
      persist((prev) => ({
        ...prev,
        selectedEmailPlan,
        lastValidatedTotal: null,
        activeOrderId: null,
      }));
    },
    [persist],
  );

  const toggleAutoBackup = useCallback(() => {
    persist((prev) => ({
      ...prev,
      includeAutoBackup: !prev.includeAutoBackup,
      lastValidatedTotal: null,
      activeOrderId: null,
    }));
  }, [persist]);

  const setPromoCode = useCallback(
    (promoCode: string) => {
      persist((prev) => ({
        ...prev,
        promoCode,
        lastValidatedTotal: null,
        activeOrderId: null,
      }));
    },
    [persist],
  );

  const setLastValidatedTotal = useCallback(
    (lastValidatedTotal: number | null) => {
      persist((prev) => ({ ...prev, lastValidatedTotal }));
    },
    [persist],
  );

  const setActiveOrderId = useCallback(
    (activeOrderId: string | null) => {
      persist((prev) => ({ ...prev, activeOrderId }));
    },
    [persist],
  );

  const clearCart = useCallback(() => {
    persist((prev) => ({
      ...prev,
      cartCleared: true,
      lastValidatedTotal: null,
      activeOrderId: null,
    }));
  }, [persist]);

  const restoreCart = useCallback(() => {
    persist((prev) => ({ ...prev, cartCleared: false }));
  }, [persist]);

  const resetAfterConfirmation = useCallback(() => {
    persist(() => ({
      ...INITIAL_ORDER,
      cartCleared: true,
    }));
  }, [persist]);

  return (
    <OrderContext.Provider
      value={{
        order,
        isHydrated,
        selectPlan,
        setBillingCycle,
        setSetupMode,
        setMigrationDetails,
        addDomain,
        removeDomain,
        clearDomains,
        setEmailPlan,
        toggleAutoBackup,
        setPromoCode,
        setLastValidatedTotal,
        setActiveOrderId,
        clearCart,
        restoreCart,
        resetAfterConfirmation,
      }}
    >
      {children}
    </OrderContext.Provider>
  );
}

export function useOrder() {
  const context = useContext(OrderContext);
  if (!context) throw new Error('useOrder must be used within an OrderProvider');
  return context;
}
