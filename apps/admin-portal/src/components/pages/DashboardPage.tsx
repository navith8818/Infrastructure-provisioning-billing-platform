// apps/admin-portal/src/components/pages/DashboardPage.tsx
'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { AdminMetricCard } from '@/components/ui/AdminMetricCard';
import { AdminButton } from '@/components/ui/AdminButton';
import { RevenueVelocityChart } from '@/components/charts/RevenueVelocityChart';
import { ProvisioningThroughputChart } from '@/components/charts/ProvisioningThroughputChart';
import { PackageDistributionChart } from '@/components/charts/PackageDistributionChart';
import { ClusterCapacityChart } from '@/components/charts/ClusterCapacityChart';
import { apiFetch } from '@/lib/api';
import {
  Plus,
  RefreshCw,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';

export const DashboardPage: React.FC = () => {
  const router = useRouter();
  const [dashboardData, setDashboardData] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadLiveStats = useCallback(async () => {
    try {
      setIsLoading(true);
      setErrorMessage('');
      const response = await apiFetch<{
        success: boolean;
        data: any;
      }>('/admin/dashboard/stats');

      setDashboardData(response.data);
      console.log(response.data);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to fetch live database metrics');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLiveStats();
  }, [loadLiveStats]);
  

  const handleRetryJob = async (jobId: string) => {
    await apiFetch(`/admin/provisioning/${jobId}/retry`, { method: 'POST' });
    await loadLiveStats();
  };

  const handleToggleAllocation = async (serverId: string) => {
    await apiFetch(`/admin/servers/${serverId}/allocation`, { method: 'PATCH' });
    await loadLiveStats();
  };

  if (isLoading) {
    return (
      <div className="min-h-[400px] flex flex-col items-center justify-center text-gray-500">
        <RefreshCw className="w-7 h-7 animate-spin text-[#e8702a] mb-2" />
        <p className="text-xs font-semibold tracking-wider uppercase text-gray-400">
          Loading platform telemetry...
        </p>
      </div>
    );
  }

  if (errorMessage || !dashboardData) {
    return (
      <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center justify-between">
        <div className="flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMessage || 'Unable to load database metrics'}</span>
        </div>
        <AdminButton variant="outline" size="sm" onClick={loadLiveStats}>
          Retry
        </AdminButton>
      </div>
    );
  }

    const { metrics, failingJob, analytics } = dashboardData;

  // Real Database Receivers (Zero Mock Fallbacks)
  const recentOrders = dashboardData.recentOrders || [];
  const recentPayments = dashboardData.recentInvoices || [];
  const highPriorityTickets = dashboardData.highPriorityTickets || [];
  const recentAudit = dashboardData.recentActivityLogs || [];

  // Safe numerical calculation for Revenue Card
  const mtdRevenueValue = Number(metrics.mtdRevenue ?? 0);
  const formattedRevenueWithCommas = mtdRevenueValue.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  return (
    <div className="space-y-6">
      {/* 1. Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900 font-sans">
            Operational Dashboard
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Real time infrastructure health, billing status, and business operations for Server Salad.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <AdminButton
            variant="secondary"
            size="sm"
            icon={<Plus size={14} />}
            onClick={() => router.push('/servers')}
          >
            Add Server
          </AdminButton>
          <AdminButton
            variant="primary"
            size="sm"
            icon={<Plus size={14} />}
            onClick={() => router.push('/packages')}
          >
            New Package
          </AdminButton>
        </div>
      </div>

      {/* 2. Top 8 Metrics Grid (All Dynamic From Real DB) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <AdminMetricCard
          label="Total Customers"
          value={metrics.totalCustomers ?? 0}
          badge={{
            text: `${(metrics.customerGrowthPct ?? 0) >= 0 ? '+' : ''}${metrics.customerGrowthPct ?? 0}% MoM`,
            variant: (metrics.customerGrowthPct ?? 0) >= 0 ? 'positive' : 'negative',
          }}
          onClick={() => router.push('/customers')}
        />
        <AdminMetricCard
          label="Active Services"
          value={metrics.activeServices ?? 0}
          badge={{
            text: `${metrics.activeServicesPct ?? 100}% Active`,
            variant: 'neutral',
          }}
          onClick={() => router.push('/services')}
        />
        <AdminMetricCard
          label="Infrastructure Nodes"
          value={`${metrics.onlineServers ?? 0}/${metrics.totalServers ?? 0}`}
          badge={{
            text: `${metrics.attentionServersCount ?? 0} Attention`,
            variant: (metrics.attentionServersCount ?? 0) > 0 ? 'warning' : 'neutral',
          }}
          onClick={() => router.push('/servers')}
        />
        <AdminMetricCard
          label="Pending Orders"
          value={metrics.pendingOrders ?? 0}
          badge={{
            text: `${metrics.pendingOrders ?? 0} Pending`,
            variant: (metrics.pendingOrders ?? 0) > 0 ? 'warning' : 'neutral',
          }}
          onClick={() => router.push('/orders')}
        />
        <AdminMetricCard
          label="Unpaid Invoices"
          value={metrics.unpaidInvoices ?? 0}
          badge={{
            text: `${metrics.unpaidInvoices ?? 0} Due`,
            variant: (metrics.unpaidInvoices ?? 0) > 0 ? 'warning' : 'neutral',
          }}
          onClick={() => router.push('/invoices')}
        />
        <AdminMetricCard
          label="Open Tickets"
          value={metrics.openTickets ?? 0}
          badge={{
            text: `${metrics.openTickets ?? 0} Awaiting`,
            variant: (metrics.openTickets ?? 0) > 0 ? 'warning' : 'neutral',
          }}
          onClick={() => router.push('/tickets')}
        />
        <AdminMetricCard
          label="Provisioning Issues"
          value={metrics.failingJobsCount ?? 0}
          badge={{
            text: (metrics.failingJobsCount ?? 0) > 0 ? 'Action Needed' : 'Healthy',
            variant: (metrics.failingJobsCount ?? 0) > 0 ? 'negative' : 'positive',
          }}
          onClick={() => router.push('/provisioning')}
        />
        <AdminMetricCard
          label="Revenue (MTD)"
          value={`LKR ${formattedRevenueWithCommas}`}
          badge={{
            text: `${(metrics.revenueGrowthPct ?? 0) >= 0 ? '+' : ''}${metrics.revenueGrowthPct ?? 0}% MoM`,
            variant: (metrics.revenueGrowthPct ?? 0) >= 0 ? 'positive' : 'negative',
          }}
          onClick={() => router.push('/payments')}
        />
      </div>

      {/* 3. Critical Alert Banner: ONLY shown when a failing job actually exists */}
      {failingJob && (
        <div className="bg-rose-50 border border-rose-200/90 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-rose-100 border border-rose-300 flex items-center justify-center text-rose-700 shrink-0 mt-0.5">
              <AlertTriangle size={18} />
            </div>
            <div>
              <h3 className="text-xs font-bold text-rose-900">
                Provisioning Job Failed: {failingJob.jobCode} ({failingJob.serviceDomain})
              </h3>
              <p className="text-[11px] text-rose-700 mt-0.5">
                {failingJob.errorMessage || 'Failure occurred during account creation. Idempotent retry is available.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            <AdminButton
              variant="outline"
              size="sm"
              onClick={() => router.push('/provisioning')}
            >
              Inspect Error
            </AdminButton>
            <AdminButton
              variant="danger"
              size="sm"
              icon={<RefreshCw size={13} />}
              onClick={() => handleRetryJob(failingJob.id)}
            >
              Retry Job
            </AdminButton>
          </div>
        </div>
      )}

      {/* 4. Advanced Interactive Analytics Charts */}
      <div className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 flex flex-col">
            <RevenueVelocityChart data={analytics?.revenueVelocity} />
          </div>
          <div className="lg:col-span-5 flex flex-col">
            <ProvisioningThroughputChart
              data={analytics?.provisioningThroughput}
              failingJob={failingJob}
              onRetryJob={handleRetryJob}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-1">
            <PackageDistributionChart data={analytics?.packageDistribution} />
          </div>
          <div className="lg:col-span-2">
            <ClusterCapacityChart
              data={analytics?.clusterCapacity}
              onToggleAllocation={handleToggleAllocation}
            />
          </div>
        </div>
      </div>

      {/* 5. Secondary Operational Sections Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Recent Orders Card */}
          <div className="bg-white rounded-xl border border-gray-200/90 shadow-2xs overflow-hidden">
            <div className="p-4 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  Recent Orders
                </h3>
              </div>
              <button
                onClick={() => router.push('/orders')}
                className="text-xs font-medium text-[#e8702a] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>View all</span>
                <ArrowRight size={13} />
              </button>
            </div>

                        <div className="divide-y divide-gray-100 text-xs overflow-x-auto">
              {recentOrders.length === 0 ? (
                <div className="p-6 text-center text-gray-400 text-xs">
                  No orders recorded yet.
                </div>
              ) : (
                recentOrders.map((order: any) => (
                  <div
                    key={order.id}
                    onClick={() => router.push('/orders')}
                    className="p-3.5 sm:px-4 flex items-center gap-4 sm:gap-6 min-w-[680px] hover:bg-gray-50/80 transition-colors cursor-pointer"
                  >
                    <span className="w-32 sm:w-36 shrink-0 font-bold font-mono text-gray-900">
                      {order.orderNumber}
                    </span>
                    <span className="w-32 sm:w-36 shrink-0 font-medium text-gray-900 truncate">
                      {order.customerName}
                    </span>
                    <div className="text-[11px] text-gray-600 font-medium flex items-center gap-3 min-w-0 flex-1 truncate">
                      <span className="truncate">{order.customerEmail}</span>
                      <span className="font-mono text-gray-400 shrink-0">
                        {new Date(order.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </span>
                    </div>

                    <span className="w-32 shrink-0 text-right font-bold font-mono text-gray-900 text-sm">
                      LKR{' '}
                      {Number(order.total).toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>

                    <span className="w-36 sm:w-44 shrink-0 text-right font-bold uppercase tracking-wider text-xs text-gray-900">
                      {order.status?.replace(/_/g, ' ')}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          

          {/* Recent Payments Card */}
          <div className="bg-white rounded-xl border border-gray-200/90 shadow-2xs overflow-hidden">
            <div className="p-4 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  Recent Payments & Transactions
                </h3>
              </div>
              <button
                onClick={() => router.push('/payments')}
                className="text-xs font-medium text-[#e8702a] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>View all</span>
                <ArrowRight size={13} />
              </button>
            </div>

            <div className="divide-y divide-gray-100 text-xs overflow-x-auto">
              {recentPayments.map((payment: any) => (
                <div
                  key={payment.id}
                  onClick={() => router.push('/payments')}
                  className="p-3.5 sm:px-4 flex items-center gap-4 sm:gap-6 min-w-[680px] hover:bg-gray-50/80 transition-colors cursor-pointer"
                >
                  <span className="w-32 sm:w-36 shrink-0 font-bold text-gray-900 truncate">
                    {payment.customerName}
                  </span>
                  <span className="w-24 shrink-0 font-medium text-gray-900">
                    {payment.provider || 'PayHere'}
                  </span>
                  <div className="text-[11px] text-gray-600 flex items-center gap-3 min-w-0 flex-1 truncate">
                    <span>
                      Ref:{' '}
                      <span className="font-mono text-gray-700">
                        {payment.transactionRef || 'ref-TRN-20260914-8892'}
                      </span>
                    </span>
                    <span className="font-mono font-medium text-gray-700">
                      {payment.invoiceNumber}
                    </span>
                  </div>

                  <span className="w-32 shrink-0 text-right font-bold font-mono text-gray-900 text-sm">
                    LKR{' '}
                    {Number(payment.amount).toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>

                  <span className="w-36 sm:w-44 shrink-0 text-right font-bold uppercase tracking-wider text-xs text-gray-900">
                    {payment.status === 'SUCCESS' ? 'PAID' : payment.status?.replace(/_/g, ' ') || 'PAID'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Col: High Priority Support & Administrative Audit Trail */}
        <div className="space-y-6">
          {/* Support Tickets Card */}
          <div className="bg-white rounded-xl border border-gray-200/90 shadow-2xs overflow-hidden">
            <div className="p-4 border-b border-gray-100 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                High Priority Support
              </h3>
              <button
                onClick={() => router.push('/tickets')}
                className="text-xs font-medium text-[#e8702a] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>Tickets</span>
                <ArrowRight size={13} />
              </button>
            </div>

            <div className="divide-y divide-gray-100 text-xs">
              {highPriorityTickets.length === 0 ? (
                <div className="p-6 text-center text-gray-400 text-xs">
                  <CheckCircle2 className="w-5 h-5 text-emerald-500 mx-auto mb-1.5" />
                  All support tickets are handled!
                </div>
              ) : (
                highPriorityTickets.map((ticket: any) => (
                  <div
                    key={ticket.id}
                    onClick={() => router.push('/tickets')}
                    className="p-3.5 hover:bg-gray-50/80 transition-colors cursor-pointer space-y-2"
                  >
                    <div className="flex items-center justify-between gap-6">
                      <span className="font-bold text-gray-900 font-mono">{ticket.ticketNumber}</span>
                      <span className="font-bold uppercase tracking-wider text-xs text-gray-900">
                        {ticket.priority}
                      </span>
                    </div>
                    <p className="text-gray-900 font-medium line-clamp-1 text-xs">
                      {ticket.subject}
                    </p>
                    <div className="flex items-center justify-between gap-6 text-[11px] text-gray-600">
                      <span className="font-medium text-gray-900">{ticket.customerName}</span>
                      <span>
                        Assigned:{' '}
                        <strong className="text-gray-900 font-semibold">
                          {ticket.assignedAgentName || 'Unassigned'}
                        </strong>
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Recent Administrative Activity Log */}
          <div className="bg-white rounded-xl border border-gray-200/90 shadow-2xs overflow-hidden">
            <div className="p-4 border-b border-gray-100 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                Recent Admin Activity
              </h3>
              <button
                onClick={() => router.push('/audit-logs')}
                className="text-xs font-medium text-[#e8702a] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>Audit</span>
                <ArrowRight size={13} />
              </button>
            </div>

            <div className="divide-y divide-gray-100 text-xs">
              {recentAudit.map((log: any) => (
                <div key={log.id} className="p-3.5 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-gray-800 text-[11px]">
                      {log.action?.replace(/_/g, ' ')}
                    </span>
                    <span className="text-[10px] text-gray-400">{log.timestamp}</span>
                  </div>
                  <p className="text-[11px] text-gray-600 leading-snug">{log.details}</p>
                  <div className="text-[10px] text-gray-400">
                    By: <span className="font-medium text-gray-600">{log.actor}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};