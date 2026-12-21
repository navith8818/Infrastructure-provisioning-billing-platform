'use client';

import React, { useState } from 'react';
import { AdminModal } from '@/components/ui/AdminModal';
import { AdminButton } from '@/components/ui/AdminButton';
import { apiFetch } from '@/lib/api';
import {
  STRATEGY_META,
  type AllocationStrategy,
  type GroupProviderType,
  type ServerGroupListItem,
} from '@/types/server-groups';
import { AlertCircle } from 'lucide-react';

interface ServerGroupFormModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  initialGroup?: ServerGroupListItem | null;
  onClose: () => void;
  onSaved: (group: ServerGroupListItem) => void;
}

const inputClass =
  'w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-[#e8702a] focus:border-[#e8702a] transition-colors';
const labelClass = 'block text-xs font-medium text-gray-700 mb-1';

export const ServerGroupFormModal: React.FC<ServerGroupFormModalProps> = ({
  isOpen,
  mode,
  initialGroup,
  onClose,
  onSaved,
}) => {
  const isEdit = mode === 'edit' && Boolean(initialGroup);

  const [name, setName] = useState(isEdit ? initialGroup?.name || '' : '');
  const [description, setDescription] = useState(
    isEdit ? initialGroup?.description || '' : '',
  );
  const [region, setRegion] = useState(isEdit ? initialGroup?.region || '' : '');
  const [providerType, setProviderType] = useState<GroupProviderType>(
    isEdit ? initialGroup?.providerType || 'HESTIACP' : 'HESTIACP',
  );
  const [allocationStrategy, setAllocationStrategy] =
    useState<AllocationStrategy>(
      isEdit ? initialGroup?.allocationStrategy || 'LEAST_LOADED' : 'LEAST_LOADED',
    );
  const [capacityThresholdPercent, setCapacityThresholdPercent] = useState<number>(
    isEdit ? initialGroup?.capacityThresholdPercent ?? 85 : 85,
  );
  const [isActive, setIsActive] = useState<boolean>(
    isEdit ? initialGroup?.isActive ?? true : true,
  );

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = 'Group name is required.';
    if (
      Number.isNaN(capacityThresholdPercent) ||
      capacityThresholdPercent < 10 ||
      capacityThresholdPercent > 100
    ) {
      errs.capacityThresholdPercent = 'Threshold must be between 10% and 100%.';
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (isSubmitting || !validate()) return;

    setIsSubmitting(true);
    setSubmitError('');

    try {
      const payload = {
        name: name.trim(),
        description: description.trim() || undefined,
        region: region.trim() || undefined,
        providerType,
        allocationStrategy,
        capacityThresholdPercent: Number(capacityThresholdPercent),
        isActive,
      };

      const saved = await apiFetch<ServerGroupListItem>(
        isEdit && initialGroup
          ? `/admin/server-groups/${initialGroup.id}`
          : '/admin/server-groups',
        {
          method: isEdit ? 'PATCH' : 'POST',
          body: JSON.stringify(payload),
        },
      );

      onSaved(saved);
      onClose();
    } catch (err: unknown) {
      setSubmitError(
        err instanceof Error && err.message
          ? err.message
          : 'Failed to save server group.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AdminModal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? `Edit ${initialGroup?.name}` : 'Create Server Group'}
      subtitle={
        isEdit
          ? 'Update allocation strategy, capacity threshold, or operational status.'
          : 'Group compatible servers together for automated account provisioning.'
      }
      maxWidth="lg"
      footer={
        <>
          <AdminButton
            type="button"
            variant="secondary"
            size="md"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </AdminButton>
          <AdminButton
            type="button"
            variant="primary"
            size="md"
            isLoading={isSubmitting}
            onClick={() => void handleSubmit()}
          >
            {isEdit ? 'Save Changes' : 'Create Group'}
          </AdminButton>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {submitError && (
          <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{submitError}</span>
          </div>
        )}

        <div>
          <label className={labelClass} htmlFor="sg-name">
            Group Name <span className="text-rose-500">*</span>
          </label>
          <input
            id="sg-name"
            type="text"
            placeholder="EU Shared Hosting — HestiaCP"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputClass}
          />
          {fieldErrors.name && (
            <p className="text-[11px] text-rose-600 mt-1">{fieldErrors.name}</p>
          )}
        </div>

        <div>
          <label className={labelClass} htmlFor="sg-desc">
            Description
          </label>
          <textarea
            id="sg-desc"
            rows={2}
            placeholder="Primary Frankfurt shared hosting pool for starter and business plans"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={inputClass}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelClass} htmlFor="sg-provider">
              Provider / Service Type <span className="text-rose-500">*</span>
            </label>
            <select
              id="sg-provider"
              value={providerType}
              onChange={(e) =>
                setProviderType(e.target.value as GroupProviderType)
              }
              className={inputClass}
            >
              <option value="HESTIACP">HestiaCP — Shared Hosting</option>
              <option value="WHM_CPANEL">WHM / cPanel — Shared Hosting</option>
              <option value="PROXMOX">Proxmox VE — VPS</option>
              <option value="OTHER">Other — Cloud</option>
            </select>
          </div>

          <div>
            <label className={labelClass} htmlFor="sg-region">
              Region (Optional)
            </label>
            <input
              id="sg-region"
              type="text"
              placeholder="Frankfurt, EU"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label className={labelClass} htmlFor="sg-strategy">
            Allocation Strategy
          </label>
          <select
            id="sg-strategy"
            value={allocationStrategy}
            onChange={(e) =>
              setAllocationStrategy(e.target.value as AllocationStrategy)
            }
            className={inputClass}
          >
            {(Object.keys(STRATEGY_META) as AllocationStrategy[]).map((key) => (
              <option key={key} value={key}>
                {STRATEGY_META[key].label}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-gray-500 mt-1">
            {STRATEGY_META[allocationStrategy].helper}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
          <div>
            <label className={labelClass} htmlFor="sg-threshold">
              Capacity Threshold (%)
            </label>
            <input
              id="sg-threshold"
              type="number"
              min={10}
              max={100}
              value={capacityThresholdPercent}
              onChange={(e) => setCapacityThresholdPercent(Number(e.target.value))}
              className={`${inputClass} font-mono`}
            />
            <p className="text-[11px] text-gray-400 mt-1">
              Servers at or above this usage are skipped.
            </p>
            {fieldErrors.capacityThresholdPercent && (
              <p className="text-[11px] text-rose-600 mt-1">
                {fieldErrors.capacityThresholdPercent}
              </p>
            )}
          </div>

          <div className="pt-5">
            <label className="flex items-center justify-between p-2.5 rounded-lg border border-gray-200 cursor-pointer">
              <div>
                <span className="text-xs font-medium text-gray-800 block">
                  Group Active
                </span>
                <span className="text-[10px] text-gray-400">
                  Allow auto-allocation from this pool
                </span>
              </div>
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 accent-[#e8702a] rounded border-gray-300"
              />
            </label>
          </div>
        </div>
      </form>
    </AdminModal>
  );
};