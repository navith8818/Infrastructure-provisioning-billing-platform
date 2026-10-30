'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { HostingProduct, OrderState, DomainItem } from '@/types/order';

interface OrderContextType {
  order: OrderState;
  selectPlan: (plan: HostingProduct) => void;
  setSetupMode: (mode: 'new' | 'migrate') => void;
  setMigrationDetails: (details: Partial<OrderState['migrationDetails']>) => void;
  addDomain: (domain: DomainItem) => void;
  removeDomain: (domainName: string) => void;
  clearDomains: () => void;
}

const DEFAULT_PLAN: HostingProduct = {
  id: 'web',
  name: 'Web Hosting',
  tagline: 'Essential',
  type: 'SHARED',
  priceMonthlyLkr: 458,
  priceRenewalUsd: 2.99,
  cpu: '2x CPU Performance',
  storage: '50 GB SSD Cloud storage',
  domainsAllowed: 5,
  trial: true,
  features: [],
};

const OrderContext = createContext<OrderContextType | undefined>(undefined);

export function OrderProvider({ children }: { children: React.ReactNode }) {
  const [order, setOrder] = useState<OrderState>({
    plan: DEFAULT_PLAN,
    setupMode: 'new', // Option A default
    migrationDetails: { sourceUrl: '', cpanelUser: '', notes: '' },
    domains: [],
  });

  useEffect(() => {
    const saved = localStorage.getItem('server_salad_order');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setOrder({
          plan: parsed.plan || DEFAULT_PLAN,
          setupMode: parsed.setupMode || 'new',
          migrationDetails: parsed.migrationDetails || { sourceUrl: '', cpanelUser: '', notes: '' },
          // Ensure domains is always guaranteed to be an array:
          domains: Array.isArray(parsed.domains) ? parsed.domains : [],
        });
      } catch (err) {
        console.error('Failed to parse cached order state', err);
      }
    }
  }, []);

  const persist = (updated: OrderState) => {
    setOrder(updated);
    localStorage.setItem('server_salad_order', JSON.stringify(updated));
  };

  const selectPlan = (plan: HostingProduct) => {
    persist({ ...order, plan, domains: [] }); // Reset domains when plan switches
  };

  const setSetupMode = (setupMode: 'new' | 'migrate') => {
    persist({ ...order, setupMode });
  };

  const setMigrationDetails = (details: Partial<OrderState['migrationDetails']>) => {
    persist({
      ...order,
      migrationDetails: { ...order.migrationDetails, ...details },
    });
  };

  const addDomain = (domain: DomainItem) => {
    const currentDomains = Array.isArray(order?.domains) ? order.domains : [];
    if (currentDomains.some((d) => d.name === domain.name)) return;
    persist({ ...order, domains: [...currentDomains, domain] });
  };

  const removeDomain = (domainName: string) => {
    const currentDomains = Array.isArray(order?.domains) ? order.domains : [];
    persist({
      ...order,
      domains: currentDomains.filter((d) => d.name !== domainName),
    });
  };

  const clearDomains = () => {
    persist({ ...order, domains: [] });
  };

  return (
    <OrderContext.Provider
      value={{
        order,
        selectPlan,
        setSetupMode,
        setMigrationDetails,
        addDomain,
        removeDomain,
        clearDomains,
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