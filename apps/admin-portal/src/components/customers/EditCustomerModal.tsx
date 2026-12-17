// apps/admin-portal/src/components/customers/EditCustomerModal.tsx
'use client';

import React, { useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { AdminModal } from '@/components/ui/AdminModal';
import { AdminButton } from '@/components/ui/AdminButton';
import {
  updateCustomer,
  type CustomerDetail,
  type UpdateCustomerPayload,
} from '@/lib/customers-api';

interface EditCustomerModalProps {
  isOpen: boolean;
  onClose: () => void;
  customer: CustomerDetail;
  onSaved: (updated: CustomerDetail) => void;
}

const INPUT_CLASS =
  'w-full bg-white border border-gray-200 rounded-lg py-2 px-3 text-xs text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-[#e8702a] focus:border-[#e8702a] transition-all';

const LABEL_CLASS = 'block text-[11px] font-semibold text-gray-700 mb-1';

export const EditCustomerModal: React.FC<EditCustomerModalProps> = ({
  isOpen,
  onClose,
  customer,
  onSaved,
}) => {
  const [form, setForm] = useState<Required<UpdateCustomerPayload>>({
    firstName: '',
    lastName: '',
    phone: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    state: '',
    postalCode: '',
    country: '',
    companyName: '',
    billingName: '',
    billingAddressLine1: '',
    billingAddressLine2: '',
    billingCity: '',
    billingState: '',
    billingPostalCode: '',
    billingCountry: '',
    taxId: '',
    currency: 'USD',
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setForm({
      firstName: customer.contact.firstName || '',
      lastName: customer.contact.lastName || '',
      phone: customer.contact.phone || '',
      addressLine1: customer.contact.addressLine1 || '',
      addressLine2: customer.contact.addressLine2 || '',
      city: customer.contact.city || '',
      state: customer.contact.state || '',
      postalCode: customer.contact.postalCode || '',
      country: customer.contact.country || '',
      companyName: customer.billing.companyName || '',
      billingName: customer.billing.billingName || '',
      billingAddressLine1: customer.billing.billingAddressLine1 || '',
      billingAddressLine2: customer.billing.billingAddressLine2 || '',
      billingCity: customer.billing.billingCity || '',
      billingState: customer.billing.billingState || '',
      billingPostalCode: customer.billing.billingPostalCode || '',
      billingCountry: customer.billing.billingCountry || '',
      taxId: customer.billing.taxId || '',
      currency: customer.billing.currency || 'USD',
    });
  }, [isOpen, customer]);

  const handleChange =
    (field: keyof Required<UpdateCustomerPayload>) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      setForm((prev) => ({ ...prev, [field]: e.target.value }));
    };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!form.firstName.trim() || !form.lastName.trim()) {
      setError('First name and last name are required.');
      return;
    }

    if (form.phone.trim() && !/^[0-9+\-().\s]*$/.test(form.phone.trim())) {
      setError('Phone number contains invalid characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      const updated = await updateCustomer(customer.id, {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        phone: form.phone.trim(),
        addressLine1: form.addressLine1.trim(),
        addressLine2: form.addressLine2.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        postalCode: form.postalCode.trim(),
        country: form.country.trim(),
        companyName: form.companyName.trim(),
        billingName: form.billingName.trim(),
        billingAddressLine1: form.billingAddressLine1.trim(),
        billingAddressLine2: form.billingAddressLine2.trim(),
        billingCity: form.billingCity.trim(),
        billingState: form.billingState.trim(),
        billingPostalCode: form.billingPostalCode.trim(),
        billingCountry: form.billingCountry.trim(),
        taxId: form.taxId.trim(),
        currency: form.currency,
      });
      onSaved(updated);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to update customer details.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AdminModal
      isOpen={isOpen}
      onClose={isSubmitting ? () => {} : onClose}
      title="Edit Customer Details"
      subtitle="Update permitted contact and billing details. Security-sensitive fields remain locked."
      maxWidth="xl"
      footer={
        <>
          <AdminButton
            variant="secondary"
            size="md"
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </AdminButton>
          <AdminButton
            variant="primary"
            size="md"
            type="submit"
            form="edit-customer-form"
            isLoading={isSubmitting}
          >
            Save Changes
          </AdminButton>
        </>
      }
    >
      <form id="edit-customer-form" onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800"
          >
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Contact Details */}
        <section className="space-y-3">
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-gray-500 border-b border-gray-100 pb-1.5">
            Contact Information
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="edit-firstName" className={LABEL_CLASS}>
                First Name *
              </label>
              <input
                id="edit-firstName"
                type="text"
                required
                maxLength={50}
                value={form.firstName}
                onChange={handleChange('firstName')}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="edit-lastName" className={LABEL_CLASS}>
                Last Name *
              </label>
              <input
                id="edit-lastName"
                type="text"
                required
                maxLength={50}
                value={form.lastName}
                onChange={handleChange('lastName')}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="edit-email" className={LABEL_CLASS}>
                Email Address (Read-Only)
              </label>
              <input
                id="edit-email"
                type="email"
                value={customer.email}
                disabled
                className="w-full bg-gray-100 border border-gray-200 rounded-lg py-2 px-3 text-xs text-gray-500 cursor-not-allowed"
              />
            </div>

            <div>
              <label htmlFor="edit-phone" className={LABEL_CLASS}>
                Phone Number
              </label>
              <input
                id="edit-phone"
                type="tel"
                maxLength={30}
                placeholder="+94 77 123 4567"
                value={form.phone}
                onChange={handleChange('phone')}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="edit-address1" className={LABEL_CLASS}>
                Address Line 1
              </label>
              <input
                id="edit-address1"
                type="text"
                maxLength={150}
                value={form.addressLine1}
                onChange={handleChange('addressLine1')}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="edit-address2" className={LABEL_CLASS}>
                Address Line 2
              </label>
              <input
                id="edit-address2"
                type="text"
                maxLength={150}
                value={form.addressLine2}
                onChange={handleChange('addressLine2')}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="edit-city" className={LABEL_CLASS}>
                City
              </label>
              <input
                id="edit-city"
                type="text"
                maxLength={80}
                value={form.city}
                onChange={handleChange('city')}
                className={INPUT_CLASS}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="edit-state" className={LABEL_CLASS}>
                  State / Province
                </label>
                <input
                  id="edit-state"
                  type="text"
                  maxLength={80}
                  value={form.state}
                  onChange={handleChange('state')}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="edit-postal" className={LABEL_CLASS}>
                  Postal Code
                </label>
                <input
                  id="edit-postal"
                  type="text"
                  maxLength={30}
                  value={form.postalCode}
                  onChange={handleChange('postalCode')}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="edit-country" className={LABEL_CLASS}>
                Country
              </label>
              <input
                id="edit-country"
                type="text"
                maxLength={80}
                value={form.country}
                onChange={handleChange('country')}
                className={INPUT_CLASS}
              />
            </div>
          </div>
        </section>

        {/* Billing Details */}
        <section className="space-y-3">
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-gray-500 border-b border-gray-100 pb-1.5">
            Billing Details
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="edit-company" className={LABEL_CLASS}>
                Company / Organization
              </label>
              <input
                id="edit-company"
                type="text"
                maxLength={120}
                value={form.companyName}
                onChange={handleChange('companyName')}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="edit-billingName" className={LABEL_CLASS}>
                Billing Contact Name
              </label>
              <input
                id="edit-billingName"
                type="text"
                maxLength={120}
                value={form.billingName}
                onChange={handleChange('billingName')}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="edit-billingAddr1" className={LABEL_CLASS}>
                Billing Address Line 1
              </label>
              <input
                id="edit-billingAddr1"
                type="text"
                maxLength={150}
                value={form.billingAddressLine1}
                onChange={handleChange('billingAddressLine1')}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="edit-billingAddr2" className={LABEL_CLASS}>
                Billing Address Line 2
              </label>
              <input
                id="edit-billingAddr2"
                type="text"
                maxLength={150}
                value={form.billingAddressLine2}
                onChange={handleChange('billingAddressLine2')}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="edit-billingCity" className={LABEL_CLASS}>
                Billing City
              </label>
              <input
                id="edit-billingCity"
                type="text"
                maxLength={80}
                value={form.billingCity}
                onChange={handleChange('billingCity')}
                className={INPUT_CLASS}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="edit-billingState" className={LABEL_CLASS}>
                  Billing State
                </label>
                <input
                  id="edit-billingState"
                  type="text"
                  maxLength={80}
                  value={form.billingState}
                  onChange={handleChange('billingState')}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="edit-billingPostal" className={LABEL_CLASS}>
                  Billing Postal
                </label>
                <input
                  id="edit-billingPostal"
                  type="text"
                  maxLength={30}
                  value={form.billingPostalCode}
                  onChange={handleChange('billingPostalCode')}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div>
              <label htmlFor="edit-billingCountry" className={LABEL_CLASS}>
                Billing Country
              </label>
              <input
                id="edit-billingCountry"
                type="text"
                maxLength={80}
                value={form.billingCountry}
                onChange={handleChange('billingCountry')}
                className={INPUT_CLASS}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="edit-taxId" className={LABEL_CLASS}>
                  Tax / VAT ID
                </label>
                <input
                  id="edit-taxId"
                  type="text"
                  maxLength={60}
                  value={form.taxId}
                  onChange={handleChange('taxId')}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="edit-currency" className={LABEL_CLASS}>
                  Currency
                </label>
                <select
                  id="edit-currency"
                  value={form.currency}
                  onChange={handleChange('currency')}
                  className={INPUT_CLASS}
                >
                  <option value="USD">USD</option>
                  <option value="LKR">LKR</option>
                  <option value="EUR">EUR</option>
                  <option value="GBP">GBP</option>
                </select>
              </div>
            </div>
          </div>
        </section>
      </form>
    </AdminModal>
  );
};