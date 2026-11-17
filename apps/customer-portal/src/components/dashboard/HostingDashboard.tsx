'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Plus, RefreshCw, ExternalLink, ChevronRight } from 'lucide-react';
import { HostingPlan, Website } from '@/types/hosting';
import { HostingOverview } from './HostingOverview';
import { WebsiteList } from './WebsiteList';
import { AddWebsiteDialog } from './AddWebsiteDialog';
import { WebsiteDetailsDialog } from './WebsiteDetailsDialog';
import { DeleteConfirmDialog } from './DeleteConfirmDialog';
import { HostingManagementDrawer } from '@/components/drawer/HostingManagementDrawer';
import { useToast } from '@/components/ui/Toast';
import { fetchHostingOverview } from '@/lib/api';

const DEFAULT_PLAN: HostingPlan = {
  id: 'srv-freshkitchen-01',
  name: 'WEB HOSTING ESSENTIAL',
  tier: 'Essential SSD NVMe',
  status: 'active',
  primaryDomain: 'freshkitchen.io',
  serverHost: 'cp1.serversalad.com',
  serverIp: '198.51.100.42',
  controlPanelPort: 8083,
  hestiaUsername: 'freshkitchen',
  productId: 'srv-salad-hosting-tier1',
  startedAt: 'Jan 15, 2026',
  updatedAt: 'Feb 15, 2026',
  renewalDate: 'Nov 15, 2026',
  renewalPrice: 9.99,
  billingCycle: 'monthly',
  autoRenew: true,
  storageUsedGb: 8.4,
  storageTotalGb: 25.0,
  storageBreakdown: {
    webGb: 5.6,
    dbGb: 2.1,
    mailGb: 0.7,
    backupGb: 0,
  },
  bandwidthUsedGb: 42.6,
  bandwidthTotalGb: 500.0,
  domainCount: 2,
  domainLimit: 5,
  websiteCount: 2,
  inodesUsed: 68420,
  inodesTotal: 250000,
  phpVersion: '8.3',
  availablePhpVersions: ['8.1', '8.2', '8.3', '8.4'],
  webServer: 'Nginx + PHP-FPM',
  sslActive: true,
  dnsNameservers: ['ns1.serversalad.com', 'ns2.serversalad.com'],
  backupSummary: {
    lastBackup: 'Today at 03:00 AM',
    retentionDays: 30,
    frequency: 'Daily',
    snapshotSizeGb: 1.8,
    totalSnapshots: 7,
  },
  mailboxesUsed: 2,
  mailboxesLimit: 10,
};

const DEFAULT_WEBSITES: Website[] = [
  {
    id: 'web_01',
    domain: 'freshkitchen.io',
    status: 'active',
    isPrimary: true,
    sslActive: true,
    sslIssuer: "Let's Encrypt Authority X3",
    sslExpiresInDays: 74,
    appType: 'WordPress',
    appVersion: '6.9',
    phpVersion: '8.3',
    documentRoot: '/home/freshkitchen/web/freshkitchen.io/public_html',
    storageUsedMb: 3380,
    databaseCount: 1,
    emailCount: 2,
    createdAt: 'Dec 23, 2025, 11:53 AM',
  },
  {
    id: 'web_02',
    domain: 'craftsalad.dev',
    status: 'active',
    isPrimary: false,
    sslActive: true,
    sslIssuer: "Let's Encrypt Authority X3",
    sslExpiresInDays: 82,
    appType: 'PHP/Static',
    appVersion: 'Nginx FastCGI',
    phpVersion: '8.3',
    documentRoot: '/home/freshkitchen/web/craftsalad.dev/public_html',
    storageUsedMb: 1200,
    databaseCount: 1,
    emailCount: 0,
    createdAt: 'Jan 13, 2026, 04:15 PM',
  },
];

export const HostingDashboard: React.FC = () => {
  const { toast } = useToast();

  const [plan, setPlan] = useState<HostingPlan>(DEFAULT_PLAN);
  const [websites, setWebsites] = useState<Website[]>(DEFAULT_WEBSITES);
  const [isLoading, setIsLoading] = useState(false);

  const [isManageDrawerOpen, setIsManageDrawerOpen] = useState(false);
  const [isAddWebsiteOpen, setIsAddWebsiteOpen] = useState(false);
  const [detailsWebsite, setDetailsWebsite] = useState<Website | null>(null);
  const [websiteToDelete, setWebsiteToDelete] = useState<Website | null>(null);

  const loadOverview = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetchHostingOverview();
      const payload = res?.data || res;
      if (payload?.plan) {
        const rawPlan = payload.plan;
        
        let formattedDate = rawPlan.renewalDate;
        if (formattedDate && formattedDate.includes('T')) {
          formattedDate = new Date(formattedDate).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          });
        }

        setPlan((prev) => ({
          ...prev,
          ...rawPlan,
          renewalDate: formattedDate || prev.renewalDate,
          status:
            rawPlan.status?.toLowerCase() === 'active'
              ? 'active'
              : rawPlan.status?.toLowerCase() || 'active',
        }));
      }
      if (payload?.websites && Array.isArray(payload.websites)) {
        const normalized = payload.websites.map((w: any) => ({
          ...w,
          status:
            w.status?.toLowerCase() === 'active'
              ? 'active'
              : w.status?.toLowerCase() || 'active',
          documentRoot:
            w.documentRoot ||
            `/home/${payload.plan?.hestiaUsername || 'freshkitchen'}/web/${w.domain}/public_html`,
          sslIssuer: w.sslIssuer || "Let's Encrypt Authority X3",
          sslExpiresInDays: w.sslExpiresInDays ?? 74,
          createdAt: w.createdAt && w.createdAt.includes('T')
            ? new Date(w.createdAt).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })
            : w.createdAt || 'Dec 23, 2025, 11:53 AM',
        }));
        setWebsites(normalized);
      }
    } catch (err) {
      console.warn('Backend overview load notice (using fallback defaults):', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleRefresh = async () => {
    await loadOverview();
    toast('Refreshed', 'Hosting telemetry synchronized from HestiaCP cluster.', 'success');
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
      domainCount: Math.max(prev.domainCount - 1, 1),
    }));
    toast('Website Removed', 'The website has been removed from your hosting plan.', 'success');
  };

  return (
    <div className="h-full flex-1 min-h-0 flex flex-col bg-[#f8f9fa] text-gray-900 overflow-hidden">
      {/* Top Subheader: Uses Full Width like Reference */}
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
            Manage your cloud hosting instance, connected websites, and HestiaCP control panel integrations.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isLoading}
            className="p-2 rounded-full bg-white hover:bg-gray-50 text-gray-500 hover:text-gray-900 border border-gray-200 shadow-2xs transition-colors focus:outline-none cursor-pointer"
            title="Refresh telemetry"
            aria-label="Refresh telemetry"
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

      {/* Main Container: Full Width px-4 sm:px-6 lg:px-8 */}
      <main className="flex-1 min-h-0 w-full px-4 sm:px-6 lg:px-8 pb-2 flex flex-col gap-3 overflow-hidden">
        {/* Upper Card: Hosting Overview & Metrics */}
        <HostingOverview
          plan={plan}
          onOpenManageDrawer={() => setIsManageDrawerOpen(true)}
          onOpenAddWebsite={() => setIsAddWebsiteOpen(true)}
          onRefresh={handleRefresh}
        />

        {/* Lower Card: Linked Websites & Domains Manager */}
        <WebsiteList
          websites={websites}
          plan={plan}
          onAddWebsite={() => setIsAddWebsiteOpen(true)}
          onManageWebsite={() => setIsManageDrawerOpen(true)}
          onOpenDetails={(site) => setDetailsWebsite(site)}
          onDeleteRequest={(site) => setWebsiteToDelete(site)}
        />
      </main>

      {/* Pinned Bottom Status Bar */}
      <footer className="shrink-0 border-t border-gray-200/80 bg-white/70 backdrop-blur-xs py-2 px-4 sm:px-6 lg:px-8">
        <div className="w-full flex items-center justify-between text-[11px] text-gray-500">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
            <span>Server Salad Cloud Infrastructure • Cluster EU-Central (London & Frankfurt)</span>
          </div>

          <div className="flex items-center gap-4">
            <span className="font-mono text-gray-400">HestiaCP v1.8</span>
            <a
              href="https://hestiacp.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-gray-500 hover:text-gray-900 transition-colors inline-flex items-center gap-1 font-medium"
            >
              <span>Docs</span>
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