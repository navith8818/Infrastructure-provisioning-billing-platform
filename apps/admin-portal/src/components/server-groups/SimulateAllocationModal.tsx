'use client';

import React from 'react';
import { AdminModal } from '@/components/ui/AdminModal';
import { AdminButton } from '@/components/ui/AdminButton';
import { AdminBadge } from '@/components/ui/AdminBadge';
import { STRATEGY_META, type SimulationResult } from '@/types/server-groups';
import { CheckCircle2, AlertTriangle, RefreshCw, Server } from 'lucide-react';

interface SimulateAllocationModalProps {
  isOpen: boolean;
  onClose: () => void;
  result: SimulationResult | null;
  isLoading: boolean;
  error: string;
  onRerun: () => void;
}

export const SimulateAllocationModal: React.FC<SimulateAllocationModalProps> = ({
  isOpen,
  onClose,
  result,
  isLoading,
  error,
  onRerun,
}) => {
  return (
    <AdminModal
      isOpen={isOpen}
      onClose={onClose}
      title="Auto-Allocation Simulation"
      subtitle="Dry-run preview — no AllocationRecord is written to the database."
      maxWidth="2xl"
      footer={
        <>
          <AdminButton
            type="button"
            variant="secondary"
            size="md"
            icon={<RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} />}
            onClick={onRerun}
            disabled={isLoading}
          >
            Re-run Simulation
          </AdminButton>
          <AdminButton type="button" variant="primary" size="md" onClick={onClose}>
            Done
          </AdminButton>
        </>
      }
    >
      <div className="space-y-4">
        {isLoading && (
          <div className="py-10 flex flex-col items-center justify-center text-gray-500 gap-2">
            <RefreshCw className="w-5 h-5 animate-spin text-[#e8702a]" />
            <span>Evaluating member nodes...</span>
          </div>
        )}

        {!isLoading && error && (
          <div className="p-3 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-xs">
            {error}
          </div>
        )}

        {!isLoading && result && (
          <>
            {/* Winning Server / No Eligible Server Banner */}
            {result.eligible && result.selectedServer ? (
              <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/60 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 text-emerald-900 font-semibold text-sm">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Next Selected Server: {result.selectedServer.name}</span>
                  </div>
                  <AdminBadge variant="positive" size="sm">
                    {STRATEGY_META[result.strategyUsed]?.label ?? result.strategyUsed}
                  </AdminBadge>
                </div>
                <p className="text-xs text-emerald-800">{result.reason}</p>
                <div className="flex items-center gap-4 text-[11px] font-mono text-emerald-900/80 pt-1">
                  <span>Host: {result.selectedServer.hostname}</span>
                  <span>Priority: #{result.selectedServer.priority}</span>
                  <span>
                    Usage: {result.selectedServer.usedAccounts}/
                    {result.selectedServer.maxAccounts} (
                    {result.selectedServer.utilizationPercent}%)
                  </span>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/70 space-y-1.5">
                <div className="flex items-center gap-2 text-amber-900 font-semibold text-sm">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>No Eligible Server Available</span>
                </div>
                <p className="text-xs text-amber-800">{result.reason}</p>
              </div>
            )}

            {/* Candidate Breakdown Table */}
            <div>
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-2">
                Evaluated Member Nodes ({result.evaluatedCandidates.length})
              </h4>

              {result.evaluatedCandidates.length === 0 ? (
                <div className="p-6 text-center border border-gray-200 rounded-xl text-gray-400">
                  No servers are assigned to this group yet.
                </div>
              ) : (
                <div className="border border-gray-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-200 text-[10px] font-semibold uppercase text-gray-500">
                        <th className="py-2.5 px-3">Server</th>
                        <th className="py-2.5 px-3">Priority</th>
                        <th className="py-2.5 px-3">Utilization</th>
                        <th className="py-2.5 px-3">Result</th>
                        <th className="py-2.5 px-3">Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 text-xs">
                      {result.evaluatedCandidates.map((c) => {
                        const isWinner = result.selectedServer?.id === c.serverId;
                        return (
                          <tr
                            key={c.serverId}
                            className={isWinner ? 'bg-emerald-50/40' : 'bg-white'}
                          >
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-gray-900 flex items-center gap-1.5">
                                <Server size={12} className="text-gray-400" />
                                <span>{c.serverName}</span>
                                {isWinner && (
                                  <AdminBadge variant="primary" size="sm">
                                    Selected
                                  </AdminBadge>
                                )}
                              </div>
                              <div className="text-[11px] font-mono text-gray-400">
                                {c.hostname}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 font-mono text-gray-700">
                              #{c.priority}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-gray-700">
                              {c.usedAccounts}/{c.maxAccounts} ({c.utilizationPercent}%)
                            </td>
                            <td className="py-2.5 px-3">
                              <AdminBadge
                                variant={c.eligible ? 'positive' : 'negative'}
                                size="sm"
                              >
                                {c.eligible ? 'Eligible' : 'Skipped'}
                              </AdminBadge>
                            </td>
                            <td className="py-2.5 px-3 text-[11px] text-gray-600">
                              {c.eligible
                                ? 'Meets all health, allocation & capacity rules'
                                : c.exclusionDetail || c.evaluationStatus}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </AdminModal>
  );
};