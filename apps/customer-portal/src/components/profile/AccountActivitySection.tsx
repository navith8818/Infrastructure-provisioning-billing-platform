// apps/customer-portal/src/components/profile/AccountActivitySection.tsx
'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Globe,
  Loader2,
  LogOut,
  Monitor,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import {
  fetchCustomerActivity,
  revokeCustomerSession,
} from '@/lib/profile-api';
import type { CustomerActivityResponse } from '@/types/account';

const ACTION_LABELS: Record<string, string> = {
  CUSTOMER_PROFILE_UPDATED: 'Profile & Contact Details Updated',
  CUSTOMER_BILLING_UPDATED: 'Billing Information Updated',
  CUSTOMER_NOTIFICATION_PREFERENCES_UPDATED: 'Notification Preferences Updated',
  PASSWORD_CHANGED: 'Account Password Changed',
  PASSWORD_RESET_REVOCATION: 'Password Reset Completed',
  SESSION_REVOKED: 'Session Revoked',
  REFRESH_TOKEN_REUSE_DETECTED: 'Security Alert: Session Reuse Blocked',
  CUSTOMER_PASSWORD_RESET_INITIATED: 'Password Reset Workflow Initiated',
  CUSTOMER_REACTIVATED: 'Account Access Reactivated',
  CUSTOMER_LOGIN_SUSPENDED: 'Account Login Access Suspended',
};

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function summarizeUserAgent(ua: string | null): string {
  if (!ua) return 'Browser Session';
  let browser = 'Browser';
  if (ua.includes('Edg/')) browser = 'Microsoft Edge';
  else if (ua.includes('Chrome/')) browser = 'Google Chrome';
  else if (ua.includes('Firefox/')) browser = 'Mozilla Firefox';
  else if (ua.includes('Safari/') && !ua.includes('Chrome/')) browser = 'Safari';

  let os = 'Desktop';
  if (ua.includes('Windows')) os = 'Windows';
  else if (ua.includes('Mac OS X') || ua.includes('Macintosh')) os = 'macOS';
  else if (ua.includes('Android')) os = 'Android';
  else if (ua.includes('iPhone') || ua.includes('iPad')) os = 'iOS';
  else if (ua.includes('Linux')) os = 'Linux';

  return `${browser} on ${os}`;
}

export const AccountActivitySection: React.FC = () => {
  const { toast } = useToast();
  const [data, setData] = useState<CustomerActivityResponse | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const loadActivity = useCallback(async (targetPage: number) => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetchCustomerActivity(targetPage, 10);
      setData(response);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to load account activity right now.';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadActivity(page);
  }, [loadActivity, page]);

  const handleRevokeSession = async (sessionId: string) => {
    setRevokingId(sessionId);
    try {
      const res = await revokeCustomerSession(sessionId);
      toast('Session Revoked', res.message, 'success');
      await loadActivity(page);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to revoke session.';
      toast('Revocation Failed', message, 'error');
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Error Banner */}
      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50/70 px-4 py-3 flex items-center justify-between gap-3 text-xs text-red-700">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => loadActivity(page)}
            className="px-3 py-1 rounded-full bg-white border border-red-200 text-red-700 font-semibold hover:bg-red-50 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Card 1: Live Active Sessions */}
      <div className="rounded-3xl border border-gray-200/80 bg-white p-5 sm:p-6 shadow-xs">
        <div className="pb-4 border-b border-gray-100 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-gray-900 tracking-tight">
              Active Portal Sessions
            </h3>
            <p className="text-xs text-gray-500">
              Devices currently signed in to your Customer Portal account
            </p>
          </div>

          <button
            type="button"
            onClick={() => loadActivity(page)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-gray-100 hover:bg-gray-200/70 text-gray-700 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        <div className="pt-4">
          {loading && !data ? (
            <div className="py-8 flex items-center justify-center gap-2 text-xs text-gray-500">
              <Loader2 className="w-4 h-4 animate-spin text-[#e8702a]" />
              <span>Loading active sessions...</span>
            </div>
          ) : data && data.activeSessions.length > 0 ? (
            <div className="space-y-3">
              {data.activeSessions.map((session) => (
                <div
                  key={session.id}
                  className="p-3.5 rounded-2xl bg-gray-50/70 border border-gray-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                        session.isCurrent
                          ? 'bg-emerald-50 border-emerald-200/80 text-emerald-600'
                          : 'bg-[#fcf5f1] border-[#e8702a]/20 text-[#e8702a]'
                      }`}
                    >
                      <Monitor className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-gray-900">
                          {summarizeUserAgent(session.userAgent)}
                        </span>
                        {session.isCurrent && (
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                            Current Session
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-gray-500 mt-1">
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Globe className="w-3 h-3 text-gray-400" />
                          {session.ipAddress || 'IP not recorded'}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-gray-400" />
                          Last used: {formatTimestamp(session.lastUsedAt)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {!session.isCurrent && (
                    <button
                      type="button"
                      onClick={() => handleRevokeSession(session.id)}
                      disabled={revokingId !== null}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white hover:bg-red-50 text-gray-700 hover:text-red-600 border border-gray-200 hover:border-red-200 transition-all cursor-pointer self-start sm:self-center shrink-0 disabled:opacity-50"
                    >
                      {revokingId === session.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <LogOut className="w-3.5 h-3.5" />
                      )}
                      <span>Revoke</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center text-xs text-gray-500">
              No active sessions found.
            </div>
          )}
        </div>
      </div>

      {/* Card 2: Recent Account Activity Log */}
      <div className="rounded-3xl border border-gray-200/80 bg-white p-5 sm:p-6 shadow-xs">
        <div className="pb-4 border-b border-gray-100 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-gray-900 tracking-tight">
              Recent Account Activity
            </h3>
            <p className="text-xs text-gray-500">
              Audit history of profile updates, billing changes, and security events
            </p>
          </div>
          {data && (
            <span className="text-[11px] font-semibold text-gray-500 bg-gray-100 px-3 py-1 rounded-full">
              {data.pagination.total} event
              {data.pagination.total === 1 ? '' : 's'}
            </span>
          )}
        </div>

        <div className="pt-4">
          {loading && !data ? (
            <div className="py-8 flex items-center justify-center gap-2 text-xs text-gray-500">
              <Loader2 className="w-4 h-4 animate-spin text-[#e8702a]" />
              <span>Loading activity log...</span>
            </div>
          ) : data && data.recentActivity.length > 0 ? (
            <>
              <div className="divide-y divide-gray-100">
                {data.recentActivity.map((event) => (
                  <div
                    key={event.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-gray-50 border border-gray-200/80 flex items-center justify-center text-[#e8702a] shrink-0 mt-0.5">
                        {event.action.includes('PASSWORD') ||
                        event.action.includes('SESSION') ||
                        event.action.includes('TOKEN') ? (
                          <ShieldCheck className="w-4 h-4" />
                        ) : (
                          <Activity className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-gray-900">
                            {ACTION_LABELS[event.action] ?? event.action}
                          </span>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                            {event.actorType === 'SELF' ? 'You' : 'System'}
                          </span>
                        </div>

                        {event.updatedFields &&
                          event.updatedFields.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                              {event.updatedFields.map((field) => (
                                <span
                                  key={field}
                                  className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-[#fcf5f1] text-[#e8702a] border border-[#e8702a]/20"
                                >
                                  {field}
                                </span>
                              ))}
                            </div>
                          )}
                      </div>
                    </div>

                    <span className="text-[11px] text-gray-400 whitespace-nowrap sm:text-right">
                      {formatTimestamp(event.createdAt)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Pagination Controls */}
              {data.pagination.totalPages > 1 && (
                <div className="pt-4 mt-2 border-t border-gray-100 flex items-center justify-between text-xs">
                  <span className="text-gray-500">
                    Page {data.pagination.page} of {data.pagination.totalPages}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={page <= 1 || loading}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 font-semibold disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Prev</span>
                    </button>
                    <button
                      type="button"
                      disabled={page >= data.pagination.totalPages || loading}
                      onClick={() =>
                        setPage((p) =>
                          Math.min(data.pagination.totalPages, p + 1),
                        )
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 font-semibold disabled:opacity-40 cursor-pointer"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="py-8 text-center">
              <p className="text-xs font-semibold text-gray-700">
                No recent account activity recorded yet
              </p>
              <p className="text-[11px] text-gray-400 mt-1">
                Profile edits, billing updates, and password changes will appear
                here automatically.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};