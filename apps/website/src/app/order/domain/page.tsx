'use client';

import React, { useState } from 'react';
import { Globe, Plus, Trash2, AlertCircle, Loader2, CheckCircle2 } from 'lucide-react';
import { useOrder } from '@/context/OrderContext';
import { apiFetch } from '@/lib/api';
import { DomainCheckResponse, DomainItem } from '@/types/order';

export default function DomainPage() {
  const { order, addDomain, removeDomain, clearDomains } = useOrder();
  const domains = order?.domains ?? [];
  const allowed = order?.plan?.domainsAllowed ?? 1;
  const slotsAvailable = allowed - domains.length;
  const [showAddForm, setShowAddForm] = useState(false);
  const [domainInput, setDomainInput] = useState('');
  const [domainType, setDomainType] = useState<'external' | 'registered'>('external');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleAddDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const clean = domainInput
      .trim()
      .toLowerCase()
      .replace(/^(https?:\/\/)/, '')
      .replace(/\/.*$/, '');

    if (!clean || !clean.includes('.') || clean.length < 4) {
      setError('Please enter a valid domain name (e.g. yourbrand.com).');
      return;
    }

    if (order.domains.some((d) => d.name === clean)) {
      setError('This domain is already added to your order.');
      return;
    }

    if (slotsAvailable <= 0) {
      setError(`Your plan allows up to ${order.plan.domainsAllowed} domains. Upgrade to add more.`);
      return;
    }

    setIsLoading(true);

    try {
      // Validate domain via Backend API Contract: POST /catalog/domains/check
      const res = await apiFetch<DomainCheckResponse>('/catalog/domains/check', {
        method: 'POST',
        body: JSON.stringify({ domain: clean, type: domainType }),
      });

      const newDomain: DomainItem = {
        name: res.domain,
        type: res.type,
        priceLkr: res.priceLkr,
        status: 'valid',
        isPointerConfigured: res.isPointerConfigured,
        suggestedNameservers: res.suggestedNameservers,
      };

      addDomain(newDomain);
      setDomainInput('');
      setShowAddForm(false);
    } catch (err: any) {
      setError(err.message || 'Domain validation failed. Please check the domain format.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <span className="text-xs font-bold uppercase tracking-widest text-[#F57E20]">Step 2: Domain</span>
        <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight mt-2 mb-3">
          Connect domains to {order.plan.name}
        </h2>
        <p className="text-white/60 text-sm leading-relaxed max-w-xl">
          Connect a domain you already own via nameservers, or register a new one to bind with your fresh hosting container.
        </p>
      </div>

      <div className="space-y-4">
        {/* Domain List Header */}
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-white/80">Configured Domains:</span>
          {order.domains.length > 0 && (
            <button
              onClick={clearDomains}
              className="text-xs font-medium text-white/50 hover:text-rose-400 transition-colors cursor-pointer"
            >
              Clear all
            </button>
          )}
        </div>

        {/* List of Configured Domains */}
        <div className="space-y-3">
          {order.domains.map((dom, idx) => (
            <div
              key={idx}
              className="bg-[#121217] border border-white/10 hover:border-white/20 rounded-2xl p-4 flex items-center justify-between transition-all"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white/60">
                  <Globe size={18} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-base font-bold text-white">{dom.name}</span>
                    <span className="text-[10px] font-bold uppercase tracking-wider bg-white/10 text-white/70 px-2 py-0.5 rounded-md">
                      {dom.type === 'external' ? 'External (Free)' : 'New Registration (+LKR 3,850/yr)'}
                    </span>
                  </div>
                  <span className="text-xs text-white/40 block mt-0.5">
                    {dom.type === 'external'
                      ? 'Point DNS nameservers to ns1.serversalad.com & ns2.serversalad.com'
                      : 'Standard annual registration & Let’s Encrypt auto-provisioning'}
                  </span>
                </div>
              </div>

              <button
                onClick={() => removeDomain(dom.name)}
                className="w-9 h-9 rounded-xl bg-white/5 hover:bg-rose-500/20 text-white/40 hover:text-rose-400 flex items-center justify-center transition-colors cursor-pointer"
                title="Remove domain"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}

          {order.domains.length === 0 && (
            <div className="p-8 text-center rounded-2xl border border-dashed border-white/15 bg-white/[0.02]">
              <Globe size={32} className="mx-auto text-white/20 mb-3" />
              <p className="text-sm font-semibold text-white/70">No domain connected yet</p>
              <p className="text-xs text-white/40 mt-1">
                You must connect at least 1 domain to activate your new hosting container.
              </p>
            </div>
          )}
        </div>

        {/* Add Domain Trigger or Inline Form */}
        {!showAddForm ? (
          <button
            onClick={() => setShowAddForm(true)}
            disabled={slotsAvailable <= 0}
            className="w-full py-4 rounded-2xl border border-dashed border-white/20 hover:border-[#F57E20]/60 bg-white/[0.02] hover:bg-[#F57E20]/5 text-sm font-semibold text-white/80 hover:text-white flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <Plus size={18} className="text-[#F57E20]" />
            <span>Add Domain</span>
          </button>
        ) : (
          <form
            onSubmit={handleAddDomain}
            className="p-5 rounded-2xl bg-[#141419] border border-white/15 space-y-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-white">Select Domain Type</span>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="text-xs text-white/40 hover:text-white"
              >
                Cancel
              </button>
            </div>

            {/* Type Switcher */}
            <div className="grid grid-cols-2 gap-2 bg-[#0b0b0e] p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setDomainType('external')}
                className={`py-2 text-xs font-semibold rounded-lg transition-all ${domainType === 'external' ? 'bg-[#F57E20] text-white' : 'text-white/60 hover:text-white'
                  }`}
              >
                External / Existing (Free)
              </button>
              <button
                type="button"
                onClick={() => setDomainType('registered')}
                className={`py-2 text-xs font-semibold rounded-lg transition-all ${domainType === 'registered' ? 'bg-[#F57E20] text-white' : 'text-white/60 hover:text-white'
                  }`}
              >
                Register New (+LKR 3,850/yr)
              </button>
            </div>

            {/* Input Box */}
            <div>
              <input
                type="text"
                placeholder={domainType === 'external' ? 'e.g. mycompany.com' : 'e.g. brandnewstartup.lk'}
                value={domainInput}
                onChange={(e) => setDomainInput(e.target.value)}
                className="w-full bg-[#0a0a0d] border border-white/15 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#F57E20] transition-colors"
              />
              {error && (
                <p className="text-xs text-rose-400 mt-2 flex items-center gap-1.5">
                  <AlertCircle size={14} /> {error}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 rounded-xl bg-[#F57E20] hover:bg-[#E06C12] text-white text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              {isLoading && <Loader2 size={14} className="animate-spin" />}
              <span>{isLoading ? 'Verifying Domain...' : 'Confirm & Add Domain'}</span>
            </button>
          </form>
        )}

        {/* Plan Capacity Footnote */}
        <div className="pt-2 flex items-center justify-between text-xs text-white/40">
          <span>
            {slotsAvailable} of {order.plan.domainsAllowed} domain slots available on your plan.
          </span>
          {slotsAvailable <= 0 && (
            <span className="text-[#F57E20] font-medium">Domain limit reached</span>
          )}
        </div>
      </div>
    </div>
  );
}