// apps/customer-portal/src/components/dashboard/HostingDashboard.tsx
'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Plus, RefreshCw, ExternalLink, ChevronRight, Info, AlertCircle } from 'lucide-react';
import { HostingPlan, Website } from '@/types/hosting';
import { HostingOverview } from './HostingOverview';
import { WebsiteList } from './WebsiteList';
import { AddWebsiteDialog } from './AddWebsiteDialog';
import { WebsiteDetailsDialog } from './WebsiteDetailsDialog';
import { DeleteConfirmDialog } from './DeleteConfirmDialog';
import { HostingManagementDrawer } from '@/components/drawer/HostingManagementDrawer';
import { useToast } from '@/components/ui/Toast';
import { fetchHostingOverview } from '@/lib/api';

const EMPTY_PLAN: HostingPlan = {
  id: '',
  name: 'No Active Plan',
  tier: 'None',
  status: 'needs_dns',
  primaryDomain: 'No domain linked',
  serverHost: 'None',
  serverIp: '0.0.0.0',
  controlPanelPort: 8083,
  hestiaUsername: '',
  renewalDate: '—',
  renewalPrice: 0,
  billingCycle: 'monthly',
  autoRenew: false,
  storageUsedGb: 0,
  storageTotalGb: 0,
  bandwidthUsedGb: 0,
  bandwidthTotalGb: 0,
  domainCount: 0,
  domainLimit: 0,
  websiteCount: 0,
  inodesUsed: 0,
  inodesTotal: 0,
  phpVersion: '—',
  webServer: '—',
  sslActive: false,
};

export const HostingDashboard: React.FC = () => {
  const { toast } = useToast();

  const [hasService, setHasService] = useState<boolean>(true);
  const [plan, setPlan] = useState<HostingPlan>(EMPTY_PLAN);
  const [websites, setWebsites] = useState<Website[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isManageDrawerOpen, setIsManageDrawerOpen] = useState(false);
  const [isAddWebsiteOpen, setIsAddWebsiteOpen] = useState(false);
  const [detailsWebsite, setDetailsWebsite] = useState<Website | null>(null);
  const [websiteToDelete, setWebsiteToDelete] = useState<Website | null>(null);

  const loadOverview = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetchHostingOverview();
      const payload = res?.data || res;

      // Handle user without hosting service
      if (!payload || payload.hasService === false || !payload.plan) {
        setHasService(false);
        setPlan(EMPTY_PLAN);
        setWebsites([]);
        return;
      }

      setHasService(true);
      const rawPlan = payload.plan;
      let formattedDate = rawPlan.renewalDate;
      if (formattedDate && formattedDate.includes('T')) {
        formattedDate = new Date(formattedDate).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        });
      }

      // Populate plan with database values
      setPlan({
        ...rawPlan,
        renewalDate: formattedDate || rawPlan.renewalDate || '—',
        status:
          rawPlan.status?.toLowerCase() === 'active'
            ? 'active'
            : rawPlan.status?.toLowerCase() || 'needs_dns',
        hestiaUsername: rawPlan.accountUsername || rawPlan.hestiaUsername || '',
      });

      // Populate websites directly from Database Response
      if (payload?.websites && Array.isArray(payload.websites)) {
        const normalized = payload.websites.map((w: any) => ({
          ...w,
          status:
            w.status?.toLowerCase() === 'active'
              ? 'active'
              : w.status?.toLowerCase() || 'active',
          documentRoot:
            w.documentRoot ||
            `/home/${rawPlan.accountUsername || rawPlan.hestiaUsername || 'user'}/web/${w.domain}/public_html`,
          sslIssuer: w.sslIssuer || "Let's Encrypt Authority",
          sslExpiresInDays: w.sslExpiresInDays ?? 90,
          createdAt:
            w.createdAt && w.createdAt.includes('T')
              ? new Date(w.createdAt).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : w.createdAt || 'N/A',
        }));
        setWebsites(normalized);
      } else {
        setWebsites([]);
      }
     } catch (err: any) {
      if (err?.message?.includes('AUTH_REDIRECT')) {
        // Redirection in progress, do not show error card
        return;
      }
      console.error('Failed to fetch hosting overview from database:', err);
      setError(err?.message || 'Failed to connect to hosting service');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleRefresh = async () => {
    await loadOverview();
    toast('Refreshed', 'Hosting data synchronized from database.', 'success');
  };

  const handleOpenAddWebsite = () => {
    if (!hasService) {
      toast('No Hosting Service', "You don't have any service yet. Please deploy a hosting plan first.", 'info');
      return;
    }
    setIsAddWebsiteOpen(true);
  };

  const handleOpenManageDrawer = () => {
    if (!hasService) {
      toast('No Hosting Service', "You don't have any service yet. Please deploy a hosting plan first.", 'info');
      return;
    }
    setIsManageDrawerOpen(true);
  };

  const handleWebsiteAdded = (newSite: Website) => {
    setWebsites((prev) => [newSite, ...prev]);
    setPlan((prev) => ({
      ...prev,
      websiteCount: prev.websiteCount + 1,
      domainCount: Math.min(prev.domainCount + 1, prev.domainLimit),
    }));
  };

  const handleWebsiteDeleted = async (websiteId: string) => {
    await new Promise((res) => setTimeout(res, 350));
    setWebsites((prev) => prev.filter((w) => w.id !== websiteId));
    setPlan((prev) => ({
      ...prev,
      websiteCount: Math.max(prev.websiteCount - 1, 0),
      domainCount: Math.max(prev.domainCount - 1, 0),
    }));
    toast('Website Removed', 'The website has been removed.', 'success');
  };

    // 1. Initial Loading / Redirecting Screen
  if (isLoading && (!plan.id || !hasService)) {
    return (
      <div className="h-full flex-1 flex flex-col items-center justify-center bg-[#f8f9fa] text-gray-900 p-8 select-none">
        <RefreshCw className="w-8 h-8 text-[#e8702a] animate-spin mb-3" />
        <p className="text-xs font-semibold text-gray-600">
          Verifying session & synchronizing dashboard...
        </p>
      </div>
    );
  }

  // 2. Fatal Server Error Display (e.g. backend offline)
  if (error && !hasService && !plan.id) {
    return (
      <div className="h-full flex-1 flex flex-col items-center justify-center bg-[#f8f9fa] text-gray-900 p-8 select-none">
        <div className="max-w-md w-full bg-white border border-rose-200 rounded-3xl p-6 text-center shadow-xs">
          <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center font-bold text-lg">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h2 className="text-base font-bold text-gray-900 mb-1">Service Unreachable</h2>
          <p className="text-xs text-gray-500 mb-4">{error}</p>
          <button
            onClick={loadOverview}
            className="px-5 py-2.5 rounded-full text-xs font-semibold bg-[#e8702a] text-white hover:bg-[#d2611f] transition-all cursor-pointer shadow-xs"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  // 3. Customer Portal Layout (accessible both with and without active services)
  return (
    <div className="h-full flex-1 min-h-0 flex flex-col bg-[#f8f9fa] text-gray-900 overflow-hidden">
      {/* Top Subheader */}
      <section className="shrink-0 w-full px-4 sm:px-6 lg:px-8 pt-3 pb-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] text-gray-400 font-medium mb-0.5">
            <span>Customer Portal</span>
            <ChevronRight className="w-3 h-3 text-gray-300" />
            <span className="text-gray-700 font-semibold">Hosting Manager</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900 tracking-tight leading-tight">
            My Hosting
          </h1>
          <p className="text-xs text-gray-500 mt-0.5 max-w-xl truncate">
            Manage your cloud hosting instance, connected websites, and control panel integrations.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isLoading}
            className="p-2 rounded-full bg-white hover:bg-gray-50 text-gray-500 hover:text-gray-900 border border-gray-200 shadow-2xs transition-colors focus:outline-none cursor-pointer"
            title="Refresh database telemetry"
            aria-label="Refresh database telemetry"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-[#e8702a]' : ''}`} />
          </button>

          <Link
            href="/hosting/new"
            className="inline-flex items-center gap-1.5 px-4 sm:px-5 py-2 rounded-full text-xs font-semibold bg-[#e8702a] hover:bg-[#d2611f] text-white shadow-sm shadow-[#e8702a]/20 transition-all hover:-translate-y-0.5 active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e8702a]"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>New Hosting</span>
          </Link>
        </div>
      </section>

            {/* Main Container */}
      <main className="flex-1 min-h-0 w-full px-4 sm:px-6 lg:px-8 pb-2 flex flex-col gap-3 overflow-hidden">
                {/* Banner when user has NO hosting service (Button removed) */}
        {!hasService && (
          <div className="shrink-0 flex items-center gap-3 p-3.5 sm:p-4 rounded-2xl bg-amber-50/90 border border-amber-200/80 text-amber-900 shadow-2xs">
            <div className="w-8 h-8 rounded-xl bg-amber-100 flex items-center justify-center text-amber-700 shrink-0">
              <Info className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-amber-950">You don&apos;t have any service yet</p>
              <p className="text-[11px] text-amber-800">
                Your portal fields are currently empty. Provision a hosting plan to link domains and websites.
              </p>
            </div>
          </div>
        )}

        {/* Upper Card: ONLY show when user has an active service (hides "No domain linked") */}
        {hasService && (
          <HostingOverview
            plan={plan}
            onOpenManageDrawer={handleOpenManageDrawer}
            onOpenAddWebsite={handleOpenAddWebsite}
            onRefresh={handleRefresh}
          />
        )}

        {/* Lower Card: Always show Websites & Domains section */}
        <WebsiteList
          websites={websites}
          plan={plan}
          onAddWebsite={handleOpenAddWebsite}
          onManageWebsite={handleOpenManageDrawer}
          onOpenDetails={(site) => setDetailsWebsite(site)}
          onDeleteRequest={(site) => setWebsiteToDelete(site)}
        />
      </main>

      {/* Pinned Bottom Status Bar */}
      <footer className="shrink-0 border-t border-gray-200/80 bg-white/70 backdrop-blur-xs py-2 px-4 sm:px-6 lg:px-8">
        <div className="w-full flex items-center justify-between text-[11px] text-gray-500">
          <div className="flex items-center gap-2">
            <span className={`w-1.5 h-1.5 rounded-full ${hasService ? 'bg-emerald-500' : 'bg-gray-400'}`}></span>
            <span>Server Salad Cloud Infrastructure</span>
          </div>

          <div className="flex items-center gap-4">
            <a
              href="https://hestiacp.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-gray-500 hover:text-gray-900 transition-colors inline-flex items-center gap-1 font-medium"
            >
              <span>Documentation</span>
              <ExternalLink className="w-2.5 h-2.5 text-gray-400" />
            </a>
          </div>
        </div>
      </footer>

      {/* Slide-Over Drawer */}
      <HostingManagementDrawer
        isOpen={isManageDrawerOpen}
        onClose={() => setIsManageDrawerOpen(false)}
        plan={plan}
        onPlanUpdated={(updated) => setPlan(updated)}
      />

      {/* Add Website Dialog */}
      <AddWebsiteDialog
        isOpen={isAddWebsiteOpen}
        onClose={() => setIsAddWebsiteOpen(false)}
        plan={plan}
        onWebsiteAdded={handleWebsiteAdded}
      />

      {/* Details Dialog */}
      <WebsiteDetailsDialog
        website={detailsWebsite}
        plan={plan}
        onClose={() => setDetailsWebsite(null)}
      />

      {/* Delete Confirmation Dialog */}
      <DeleteConfirmDialog
        website={websiteToDelete}
        isOpen={!!websiteToDelete}
        onClose={() => setWebsiteToDelete(null)}
        onConfirm={handleWebsiteDeleted}
      />
    </div>
  );
};