'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { HostingProduct, OrderState, DomainItem, EmailPlan } from '@/types/order';

interface OrderContextType {
  order: OrderState;
  selectPlan: (plan: HostingProduct) => void;
  setSetupMode: (mode: 'new' | 'migrate') => void;
  setMigrationDetails: (details: Partial<OrderState['migrationDetails']>) => void;
  addDomain: (domain: DomainItem) => void;
  removeDomain: (domainName: string) => void;
  clearDomains: () => void;
  setEmailPlan: (emailPlan: EmailPlan | null) => void;
  toggleAutoBackup: () => void; // Step 4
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

const DEFAULT_MIGRATION_DETAILS: OrderState['migrationDetails'] = {
  sourceUrl: '',
  cpanelUser: '',
  notes: '',
};
const DEFAULT_ORDER: OrderState = {
  plan: DEFAULT_PLAN,
  setupMode: 'new',
  migrationDetails: DEFAULT_MIGRATION_DETAILS,
  domains: [],
  selectedEmailPlan: null,
  includeAutoBackup: true, // Defaults to true per API_CONTRACT
};

const OrderContext = createContext<OrderContextType | undefined>(undefined);

export function OrderProvider({ children }: { children: React.ReactNode }) {
  const [order, setOrder] = useState<OrderState>(DEFAULT_ORDER);
  useEffect(() => {
    const saved = localStorage.getItem('server_salad_order');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          setOrder({
            ...DEFAULT_ORDER,
            ...parsed,
            plan: parsed.plan ?? DEFAULT_PLAN,
            domains: Array.isArray(parsed.domains) ? parsed.domains : [],
            migrationDetails: {
              ...DEFAULT_MIGRATION_DETAILS,
              ...(parsed.migrationDetails ?? {}),
            },
          });
        }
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
    persist({ ...order, plan, domains: [], selectedEmailPlan: null });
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
    if (order.domains.some((d) => d.name === domain.name)) return;
    persist({ ...order, domains: [...order.domains, domain] });
  };

  const removeDomain = (domainName: string) => {
    const updatedDomains = order.domains.filter((d) => d.name !== domainName);
    // If assigned email domain was deleted, reassign or set to null
    let updatedEmail = order.selectedEmailPlan;
    if (updatedEmail?.assignedDomain === domainName) {
      updatedEmail = {
        ...updatedEmail,
        assignedDomain: updatedDomains[0]?.name || null,
      };
    }
    persist({
      ...order,
      domains: updatedDomains,
      selectedEmailPlan: updatedEmail,
    });
  };

  const clearDomains = () => {
    persist({ ...order, domains: [], selectedEmailPlan: null });
  };

  const setEmailPlan = (selectedEmailPlan: EmailPlan | null) => {
    persist({ ...order, selectedEmailPlan });
  };

  const toggleAutoBackup = () => {
    persist({
      ...order,
      includeAutoBackup: !order.includeAutoBackup,
    });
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
        setEmailPlan,
        toggleAutoBackup,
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