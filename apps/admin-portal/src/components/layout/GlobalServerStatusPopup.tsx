// apps/admin-portal/src/components/layout/GlobalServerStatusPopup.tsx
'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { apiFetch } from '@/lib/api';
import { useAdminAuth } from '@/context/AdminAuthContext';
import {
  AlertTriangle,
  CheckCircle2,
  Wrench,
  PowerOff,
  X,
  ArrowRight,
  Server,
} from 'lucide-react';

export interface ServerStatusChangeEvent {
  id: string;
  serverId: string;
  serverName: string;
  hostname: string;
  previousStatus: 'ACTIVE' | 'MAINTENANCE' | 'DISABLED' | 'OFFLINE';
  newStatus: 'ACTIVE' | 'MAINTENANCE' | 'DISABLED' | 'OFFLINE';
  reason: string;
  source: 'MONITOR' | 'MANUAL';
  changedAt: string;
}

interface StatusEventsResponse {
  serverTime: string;
  events: ServerStatusChangeEvent[];
}

const POLL_MS = 15_000; // Poll lightweight in-memory endpoint every 15s
const AUTO_DISMISS_MS = 10_000;

export const GlobalServerStatusPopup: React.FC = () => {
  const { user, isLoading, hasPermission } = useAdminAuth();
  const canReadServers = hasPermission('servers.read');
  const [popups, setPopups] = useState<ServerStatusChangeEvent[]>([]);
  const lastSeenRef = useRef<string>(new Date().toISOString());
  const seenIdsRef = useRef<Set<string>>(new Set());

  const dismissPopup = (id: string) => {
    setPopups((prev) => prev.filter((p) => p.id !== id));
  };

  useEffect(() => {
    if (isLoading || !user || !canReadServers) return;

    let cancelled = false;
    lastSeenRef.current = new Date().toISOString();

    const pollEvents = async () => {
      if (cancelled || document.hidden) return;
      try {
        const qs = encodeURIComponent(lastSeenRef.current);
        const res = await apiFetch<StatusEventsResponse>(
          `/admin/servers/status-events?since=${qs}`,
        );
        if (cancelled) return;

        if (res?.serverTime) {
          lastSeenRef.current = res.serverTime;
        }

        if (Array.isArray(res?.events) && res.events.length > 0) {
          const fresh = res.events.filter((e) => !seenIdsRef.current.has(e.id));
          if (fresh.length === 0) return;

          fresh.forEach((evt) => {
            seenIdsRef.current.add(evt.id);
            // Notify DashboardPage / ServersPage to auto-refresh live data
            window.dispatchEvent(
              new CustomEvent('serversalad:server-status-changed', {
                detail: evt,
              }),
            );

            // Auto-dismiss non-critical popups after 10s (keep OFFLINE until dismissed or 20s)
            const duration =
              evt.newStatus === 'OFFLINE' ? AUTO_DISMISS_MS * 2 : AUTO_DISMISS_MS;
            setTimeout(() => {
              setPopups((prev) => prev.filter((p) => p.id !== evt.id));
            }, duration);
          });

          setPopups((prev) => [...fresh, ...prev].slice(0, 4));
        }
      } catch {
        // Silent fail — never interrupt admin workflow if a single poll drops
      }
    };

    const interval = setInterval(pollEvents, POLL_MS);
    const onVisible = () => {
      if (!document.hidden) void pollEvents();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      cancelled = true;
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [user, isLoading, canReadServers]);

  if (!user || !canReadServers || popups.length === 0) return null;

  const getTheme = (status: ServerStatusChangeEvent['newStatus']) => {
    switch (status) {
      case 'ACTIVE':
        return {
          wrap: 'bg-emerald-50/95 border-emerald-300 text-emerald-950',
          badge: 'bg-emerald-600 text-white',
          icon: <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />,
        };
      case 'OFFLINE':
        return {
          wrap: 'bg-rose-50/95 border-rose-300 text-rose-950',
          badge: 'bg-rose-600 text-white',
          icon: <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />,
        };
      case 'MAINTENANCE':
        return {
          wrap: 'bg-amber-50/95 border-amber-300 text-amber-950',
          badge: 'bg-amber-500 text-white',
          icon: <Wrench className="w-5 h-5 text-amber-600 shrink-0" />,
        };
      default:
        return {
          wrap: 'bg-slate-50/95 border-slate-300 text-slate-900',
          badge: 'bg-slate-600 text-white',
          icon: <PowerOff className="w-5 h-5 text-slate-600 shrink-0" />,
        };
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-4 left-1/2 -translate-x-1/2 z-[9999] w-[calc(100%-2rem)] max-w-2xl flex flex-col gap-2.5 pointer-events-none"
    >
      {popups.map((evt) => {
        const theme = getTheme(evt.newStatus);
        return (
          <div
            key={evt.id}
            className={`pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-2xl border shadow-xl backdrop-blur-md transition-all ${theme.wrap}`}
          >
            <div className="mt-0.5">{theme.icon}</div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 text-xs font-bold">
                  <Server className="w-3.5 h-3.5 opacity-70" />
                  {evt.serverName}
                </span>
                <span className="text-[11px] opacity-70 font-mono">
                  ({evt.hostname})
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider">
                  <span className="px-1.5 py-0.5 rounded bg-slate-600 text-white">
                    {evt.previousStatus}
                  </span>
                  <ArrowRight className="w-3 h-3" />
                  <span className={`px-1.5 py-0.5 rounded ${theme.badge}`}>
                    {evt.newStatus}
                  </span>
                </span>
              </div>

              <p className="text-xs opacity-80 mt-1 truncate">{evt.reason}</p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Link
                href="/servers"
                onClick={() => dismissPopup(evt.id)}
                className="text-[11px] font-semibold underline underline-offset-2 opacity-80 hover:opacity-100"
              >
                View
              </Link>
              <button
                type="button"
                onClick={() => dismissPopup(evt.id)}
                aria-label="Dismiss notification"
                className="p-1 rounded-lg hover:bg-black/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};