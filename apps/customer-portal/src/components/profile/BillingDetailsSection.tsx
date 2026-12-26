// apps/customer-portal/src/components/profile/BillingDetailsSection.tsx
'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Building,
  Check,
  Coins,
  Copy,
  FileText,
  Loader2,
  MapPin,
  Receipt,
} from 'lucide-react';
import { useAccount } from '@/context/AccountContext';
import { useToast } from '@/components/ui/Toast';
import { updateCustomerBilling } from '@/lib/profile-api';
import { CURRENCY_OPTIONS, type PermittedCurrency } from '@/types/account';

const TAX_ID_PATTERN = /^[A-Za-z0-9\-.\s/]*$/;

export const BillingDetailsSection: React.FC = () => {
  const { customerProfile, applyProfileResponse } = useAccount();
  const { toast } = useToast();

  const [companyName, setCompanyName] = useState('');
  const [billingName, setBillingName] = useState('');
  const [taxId, setTaxId] = useState('');
  const [currency, setCurrency] = useState<PermittedCurrency>('USD');
  const [billingAddressLine1, setBillingAddressLine1] = useState('');
  const [billingAddressLine2, setBillingAddressLine2] = useState('');
  const [billingCity, setBillingCity] = useState('');
  const [billingState, setBillingState] = useState('');
  const [billingPostalCode, setBillingPostalCode] = useState('');
  const [billingCountry, setBillingCountry] = useState('');

  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!customerProfile) return;
    const b = customerProfile.billing;
    setCompanyName(b.companyName || '');
    setBillingName(b.billingName || '');
    setTaxId(b.taxId || '');
    setCurrency(b.currency || 'USD');
    setBillingAddressLine1(b.billingAddressLine1 || '');
    setBillingAddressLine2(b.billingAddressLine2 || '');
    setBillingCity(b.billingCity || '');
    setBillingState(b.billingState || '');
    setBillingPostalCode(b.billingPostalCode || '');
    setBillingCountry(b.billingCountry || '');
  }, [customerProfile]);

  const handleCopyContactAddress = () => {
    if (!customerProfile) return;
    const c = customerProfile.contact;
    setBillingAddressLine1(c.addressLine1 || '');
    setBillingAddressLine2(c.addressLine2 || '');
    setBillingCity(c.city || '');
    setBillingState(c.state || '');
    setBillingPostalCode(c.postalCode || '');
    setBillingCountry(c.country || '');
    toast(
      'Address Copied',
      'Contact address copied into billing fields. Click Save to apply.',
      'info',
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedTaxId = taxId.trim();
    if (trimmedTaxId && !TAX_ID_PATTERN.test(trimmedTaxId)) {
      setFormError(
        'Tax / VAT ID can only contain letters, numbers, hyphens, dots, slashes, and spaces.',
      );
      return;
    }

    setIsSaving(true);
    try {
      const updated = await updateCustomerBilling({
        companyName: companyName.trim(),
        billingName: billingName.trim(),
        taxId: trimmedTaxId,
        currency,
        billingAddressLine1: billingAddressLine1.trim(),
        billingAddressLine2: billingAddressLine2.trim(),
        billingCity: billingCity.trim(),
        billingState: billingState.trim(),
        billingPostalCode: billingPostalCode.trim(),
        billingCountry: billingCountry.trim(),
      });

      applyProfileResponse(updated);
      toast(
        'Billing Details Saved',
        'Your invoicing and tax billing profile has been updated.',
        'success',
      );
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Failed to update billing details. Please try again.';
      setFormError(message);
      toast('Update Failed', message, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="rounded-3xl border border-gray-200/80 bg-white p-5 sm:p-6 shadow-xs">
      <div className="pb-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-gray-900 tracking-tight">
            Billing &amp; Invoicing Information
          </h3>
          <p className="text-xs text-gray-500">
            Legal entity details, Tax/VAT registration, invoicing address, and preferred billing currency
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopyContactAddress}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-semibold text-gray-700 bg-gray-100 hover:bg-[#fcf5f1] hover:text-[#e8702a] border border-gray-200/80 transition-all cursor-pointer self-start sm:self-center shrink-0"
        >
          <Copy className="w-3 h-3" />
          <span>Copy from Contact Address</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="pt-5 space-y-6">
        {formError && (
          <div className="rounded-2xl border border-red-200 bg-red-50/70 px-4 py-3 flex items-start gap-2.5 text-xs text-red-700">
            <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
            <span>{formError}</span>
          </div>
        )}

        {/* Section 1: Legal Entity, Tax & Currency */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {/* Company / Organization */}
          <div>
            <label
              htmlFor="billing-company"
              className="block text-xs font-semibold text-gray-700 mb-1.5"
            >
              Company / Organization
            </label>
            <div className="relative">
              <Building className="w-3.5 h-3.5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="billing-company"
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                maxLength={120}
                placeholder="Company or personal"
                className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-none focus:border-[#e8702a] text-gray-900 font-medium transition-all"
              />
            </div>
          </div>

          {/* Billing Contact / Invoice Recipient Name */}
          <div>
            <label
              htmlFor="billing-name"
              className="block text-xs font-semibold text-gray-700 mb-1.5"
            >
              Billing Contact Name
            </label>
            <div className="relative">
              <Receipt className="w-3.5 h-3.5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="billing-name"
                type="text"
                value={billingName}
                onChange={(e) => setBillingName(e.target.value)}
                maxLength={120}
                placeholder="Name printed on invoices"
                className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-none focus:border-[#e8702a] text-gray-900 font-medium transition-all"
              />
            </div>
          </div>

          {/* Tax / VAT ID */}
          <div>
            <label
              htmlFor="billing-tax-id"
              className="block text-xs font-semibold text-gray-700 mb-1.5"
            >
              Tax / VAT ID
            </label>
            <div className="relative">
              <FileText className="w-3.5 h-3.5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="billing-tax-id"
                type="text"
                value={taxId}
                onChange={(e) => setTaxId(e.target.value)}
                maxLength={60}
                placeholder="e.g. VAT-123456789"
                className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-none focus:border-[#e8702a] text-gray-900 font-medium transition-all"
              />
            </div>
          </div>

          {/* Preferred Currency */}
          <div>
            <label
              htmlFor="billing-currency"
              className="block text-xs font-semibold text-gray-700 mb-1.5"
            >
              Billing Currency
            </label>
            <div className="relative">
              <Coins className="w-3.5 h-3.5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <select
                id="billing-currency"
                value={currency}
                onChange={(e) =>
                  setCurrency(e.target.value as PermittedCurrency)
                }
                className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-none focus:border-[#e8702a] text-gray-900 font-medium transition-all cursor-pointer"
              >
                {CURRENCY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Section 2: Billing Postal Address */}
        <div className="pt-4 border-t border-gray-100">
          <div className="flex items-center gap-1.5 mb-3">
            <MapPin className="w-3.5 h-3.5 text-[#e8702a]" />
            <h4 className="text-xs font-bold text-gray-800 uppercase tracking-wider">
              Invoicing Postal Address
            </h4>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            <div>
              <label
                htmlFor="billing-address1"
                className="block text-xs font-semibold text-gray-700 mb-1.5"
              >
                Billing Address Line 1
              </label>
              <input
                id="billing-address1"
                type="text"
                value={billingAddressLine1}
                onChange={(e) => setBillingAddressLine1(e.target.value)}
                maxLength={150}
                placeholder="Street address"
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-none focus:border-[#e8702a] text-gray-900 font-medium transition-all"
              />
            </div>

            <div>
              <label
                htmlFor="billing-address2"
                className="block text-xs font-semibold text-gray-700 mb-1.5"
              >
                Billing Address Line 2
              </label>
              <input
                id="billing-address2"
                type="text"
                value={billingAddressLine2}
                onChange={(e) => setBillingAddressLine2(e.target.value)}
                maxLength={150}
                placeholder="Floor, suite, building (optional)"
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-none focus:border-[#e8702a] text-gray-900 font-medium transition-all"
              />
            </div>

            <div>
              <label
                htmlFor="billing-city"
                className="block text-xs font-semibold text-gray-700 mb-1.5"
              >
                Billing City
              </label>
              <input
                id="billing-city"
                type="text"
                value={billingCity}
                onChange={(e) => setBillingCity(e.target.value)}
                maxLength={80}
                placeholder="Colombo"
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-none focus:border-[#e8702a] text-gray-900 font-medium transition-all"
              />
            </div>

            <div>
              <label
                htmlFor="billing-state"
                className="block text-xs font-semibold text-gray-700 mb-1.5"
              >
                State / Province
              </label>
              <input
                id="billing-state"
                type="text"
                value={billingState}
                onChange={(e) => setBillingState(e.target.value)}
                maxLength={80}
                placeholder="Western Province"
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-none focus:border-[#e8702a] text-gray-900 font-medium transition-all"
              />
            </div>

            <div>
              <label
                htmlFor="billing-postal"
                className="block text-xs font-semibold text-gray-700 mb-1.5"
              >
                Postal Code
              </label>
              <input
                id="billing-postal"
                type="text"
                value={billingPostalCode}
                onChange={(e) => setBillingPostalCode(e.target.value)}
                maxLength={30}
                placeholder="00100"
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-none focus:border-[#e8702a] text-gray-900 font-medium transition-all"
              />
            </div>

            <div>
              <label
                htmlFor="billing-country"
                className="block text-xs font-semibold text-gray-700 mb-1.5"
              >
                Country
              </label>
              <input
                id="billing-country"
                type="text"
                value={billingCountry}
                onChange={(e) => setBillingCountry(e.target.value)}
                maxLength={80}
                placeholder="Sri Lanka"
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-none focus:border-[#e8702a] text-gray-900 font-medium transition-all"
              />
            </div>
          </div>
        </div>

        {/* Submit Button */}
        <div className="pt-3 border-t border-gray-100 flex justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-semibold bg-[#e8702a] hover:bg-[#d2611f] text-white shadow-2xs transition-all cursor-pointer disabled:opacity-50"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Saving Billing Details...</span>
              </>
            ) : (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Save Billing Information</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};