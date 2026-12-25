// apps/customer-portal/src/components/profile/PersonalDetailsSection.tsx
'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Globe,
  Languages,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Phone,
  User,
} from 'lucide-react';
import { useAccount } from '@/context/AccountContext';
import { useToast } from '@/components/ui/Toast';
import { updateCustomerProfile } from '@/lib/profile-api';
import {
  LANGUAGE_OPTIONS,
  TIMEZONE_OPTIONS,
  type PermittedLanguage,
  type PermittedTimezone,
} from '@/types/account';

const PHONE_PATTERN = /^[0-9+\-().\s]*$/;

export const PersonalDetailsSection: React.FC = () => {
  const { customerProfile, applyProfileResponse } = useAccount();
  const { toast } = useToast();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [city, setCity] = useState('');
  const [stateRegion, setStateRegion] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [country, setCountry] = useState('');
  const [timezone, setTimezone] = useState<PermittedTimezone>('UTC');
  const [language, setLanguage] = useState<PermittedLanguage>('en');

  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!customerProfile) return;
    setFirstName(customerProfile.account.firstName || '');
    setLastName(customerProfile.account.lastName || '');
    setPhone(customerProfile.contact.phone || '');
    setAddressLine1(customerProfile.contact.addressLine1 || '');
    setAddressLine2(customerProfile.contact.addressLine2 || '');
    setCity(customerProfile.contact.city || '');
    setStateRegion(customerProfile.contact.state || '');
    setPostalCode(customerProfile.contact.postalCode || '');
    setCountry(customerProfile.contact.country || '');
    setTimezone(customerProfile.preferences.timezone || 'UTC');
    setLanguage(customerProfile.preferences.language || 'en');
  }, [customerProfile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedFirst = firstName.trim();
    const trimmedLast = lastName.trim();
    const trimmedPhone = phone.trim();

    if (!trimmedFirst || !trimmedLast) {
      setFormError('First name and last name are required.');
      return;
    }

    if (trimmedFirst.length > 50 || trimmedLast.length > 50) {
      setFormError('First name and last name must not exceed 50 characters.');
      return;
    }

    if (trimmedPhone && !PHONE_PATTERN.test(trimmedPhone)) {
      setFormError(
        'Phone number can only contain digits, spaces, +, -, (), and dots.',
      );
      return;
    }

    setIsSaving(true);
    try {
      const updated = await updateCustomerProfile({
        firstName: trimmedFirst,
        lastName: trimmedLast,
        phone: trimmedPhone,
        addressLine1: addressLine1.trim(),
        addressLine2: addressLine2.trim(),
        city: city.trim(),
        state: stateRegion.trim(),
        postalCode: postalCode.trim(),
        country: country.trim(),
        timezone,
        language,
      });

      applyProfileResponse(updated);
      toast(
        'Profile Updated',
        'Your personal and contact details have been saved.',
        'success',
      );
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Failed to save profile changes. Please try again.';
      setFormError(message);
      toast('Update Failed', message, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const email = customerProfile?.account.email ?? '';
  const emailVerified = customerProfile?.account.emailVerified ?? false;

  return (
    <div className="rounded-3xl border border-gray-200/80 bg-white p-5 sm:p-6 shadow-xs">
      <div className="pb-4 border-b border-gray-100 flex items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-gray-900 tracking-tight">
            Personal &amp; Contact Information
          </h3>
          <p className="text-xs text-gray-500">
            Update your name, contact address, and portal localization preferences
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="pt-5 space-y-6">
        {formError && (
          <div className="rounded-2xl border border-red-200 bg-red-50/70 px-4 py-3 flex items-start gap-2.5 text-xs text-red-700">
            <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
            <span>{formError}</span>
          </div>
        )}

        {/* Section 1: Core Identity & Email Status */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {/* First Name */}
          <div>
            <label
              htmlFor="profile-first-name"
              className="block text-xs font-semibold text-gray-700 mb-1.5"
            >
              First Name <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <User className="w-3.5 h-3.5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="profile-first-name"
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                maxLength={50}
                required
                placeholder="First name"
                className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-none focus:border-[#e8702a] text-gray-900 font-medium transition-all"
              />
            </div>
          </div>

          {/* Last Name */}
          <div>
            <label
              htmlFor="profile-last-name"
              className="block text-xs font-semibold text-gray-700 mb-1.5"
            >
              Last Name <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <User className="w-3.5 h-3.5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="profile-last-name"
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                maxLength={50}
                required
                placeholder="Last name"
                className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-none focus:border-[#e8702a] text-gray-900 font-medium transition-all"
              />
            </div>
          </div>

          {/* Primary Email (Read-Only Protected) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="profile-email"
                className="text-xs font-semibold text-gray-700"
              >
                Primary Email
              </label>
              {emailVerified ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-full">
                  <CheckCircle2 className="w-2.5 h-2.5" />
                  Verified
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200/80 px-2 py-0.5 rounded-full">
                  <AlertCircle className="w-2.5 h-2.5" />
                  Unverified
                </span>
              )}
            </div>
            <div className="relative">
              <Mail className="w-3.5 h-3.5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="profile-email"
                type="email"
                value={email}
                readOnly
                disabled
                className="w-full pl-9 pr-8 py-2 text-xs rounded-xl bg-gray-100/90 border border-gray-200 text-gray-500 font-medium cursor-not-allowed"
              />
              <Lock
                className="w-3.5 h-3.5 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2"
                aria-label="Protected login identifier"
              />
            </div>
            <p className="text-[10px] text-gray-400 mt-1">
              Login email is protected and cannot be modified directly.
            </p>
          </div>
        </div>

        {/* Section 2: Contact Details */}
        <div className="pt-4 border-t border-gray-100">
          <div className="flex items-center gap-1.5 mb-3">
            <MapPin className="w-3.5 h-3.5 text-[#e8702a]" />
            <h4 className="text-xs font-bold text-gray-800 uppercase tracking-wider">
              Contact Information
            </h4>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {/* Phone Number */}
            <div>
              <label
                htmlFor="profile-phone"
                className="block text-xs font-semibold text-gray-700 mb-1.5"
              >
                Phone Number
              </label>
              <div className="relative">
                <Phone className="w-3.5 h-3.5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="profile-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  maxLength={30}
                  placeholder="+94 77 123 4567"
                  className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-none focus:border-[#e8702a] text-gray-900 font-medium transition-all"
                />
              </div>
            </div>

            {/* Address Line 1 */}
            <div>
              <label
                htmlFor="profile-address1"
                className="block text-xs font-semibold text-gray-700 mb-1.5"
              >
                Address Line 1
              </label>
              <input
                id="profile-address1"
                type="text"
                value={addressLine1}
                onChange={(e) => setAddressLine1(e.target.value)}
                maxLength={150}
                placeholder="Street address"
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-none focus:border-[#e8702a] text-gray-900 font-medium transition-all"
              />
            </div>

            {/* Address Line 2 */}
            <div>
              <label
                htmlFor="profile-address2"
                className="block text-xs font-semibold text-gray-700 mb-1.5"
              >
                Address Line 2
              </label>
              <input
                id="profile-address2"
                type="text"
                value={addressLine2}
                onChange={(e) => setAddressLine2(e.target.value)}
                maxLength={150}
                placeholder="Apartment, suite, etc. (optional)"
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-none focus:border-[#e8702a] text-gray-900 font-medium transition-all"
              />
            </div>

            {/* City */}
            <div>
              <label
                htmlFor="profile-city"
                className="block text-xs font-semibold text-gray-700 mb-1.5"
              >
                City
              </label>
              <input
                id="profile-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                maxLength={80}
                placeholder="Colombo"
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-none focus:border-[#e8702a] text-gray-900 font-medium transition-all"
              />
            </div>

            {/* State / Province */}
            <div>
              <label
                htmlFor="profile-state"
                className="block text-xs font-semibold text-gray-700 mb-1.5"
              >
                State / Province
              </label>
              <input
                id="profile-state"
                type="text"
                value={stateRegion}
                onChange={(e) => setStateRegion(e.target.value)}
                maxLength={80}
                placeholder="Western Province"
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-none focus:border-[#e8702a] text-gray-900 font-medium transition-all"
              />
            </div>

            {/* Postal Code & Country */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="profile-postal"
                  className="block text-xs font-semibold text-gray-700 mb-1.5"
                >
                  Postal Code
                </label>
                <input
                  id="profile-postal"
                  type="text"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  maxLength={30}
                  placeholder="00100"
                  className="w-full px-3 py-2 text-xs rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-none focus:border-[#e8702a] text-gray-900 font-medium transition-all"
                />
              </div>
              <div>
                <label
                  htmlFor="profile-country"
                  className="block text-xs font-semibold text-gray-700 mb-1.5"
                >
                  Country
                </label>
                <input
                  id="profile-country"
                  type="text"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  maxLength={80}
                  placeholder="Sri Lanka"
                  className="w-full px-3 py-2 text-xs rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-none focus:border-[#e8702a] text-gray-900 font-medium transition-all"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Section 3: Portal Localization */}
        <div className="pt-4 border-t border-gray-100">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {/* Timezone */}
            <div>
              <label
                htmlFor="profile-timezone"
                className="block text-xs font-semibold text-gray-700 mb-1.5"
              >
                Portal Timezone
              </label>
              <div className="relative">
                <Globe className="w-3.5 h-3.5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <select
                  id="profile-timezone"
                  value={timezone}
                  onChange={(e) =>
                    setTimezone(e.target.value as PermittedTimezone)
                  }
                  className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-none focus:border-[#e8702a] text-gray-900 font-medium transition-all cursor-pointer"
                >
                  {TIMEZONE_OPTIONS.map((tz) => (
                    <option key={tz.value} value={tz.value}>
                      {tz.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Language */}
            <div>
              <label
                htmlFor="profile-language"
                className="block text-xs font-semibold text-gray-700 mb-1.5"
              >
                Interface Language
              </label>
              <div className="relative">
                <Languages className="w-3.5 h-3.5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <select
                  id="profile-language"
                  value={language}
                  onChange={(e) =>
                    setLanguage(e.target.value as PermittedLanguage)
                  }
                  className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-none focus:border-[#e8702a] text-gray-900 font-medium transition-all cursor-pointer"
                >
                  {LANGUAGE_OPTIONS.map((lang) => (
                    <option key={lang.value} value={lang.value}>
                      {lang.label}
                    </option>
                  ))}
                </select>
              </div>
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
                <span>Saving Changes...</span>
              </>
            ) : (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Save Personal &amp; Contact Details</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};