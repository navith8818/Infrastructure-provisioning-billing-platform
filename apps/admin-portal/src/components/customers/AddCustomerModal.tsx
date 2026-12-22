// apps/admin-portal/src/components/customers/AddCustomerModal.tsx
'use client';

import React, { useState } from 'react';
import { AlertCircle, Plus } from 'lucide-react';
import { AdminModal } from '@/components/ui/AdminModal';
import { AdminButton } from '@/components/ui/AdminButton';
import { createCustomer, type CustomerDetail } from '@/lib/customers-api';

interface AddCustomerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (customer: CustomerDetail) => void;
}

const INPUT_CLASS =
  'w-full bg-white border border-gray-200 rounded-lg py-2 px-3 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#e8702a]/20 focus:border-[#e8702a] transition-all';

const LABEL_CLASS = 'block text-xs font-semibold text-gray-700 mb-1';

const AddCustomerModalContent: React.FC<Omit<AddCustomerModalProps, 'isOpen'>> = ({
  onClose,
  onCreated,
}) => {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [phone, setPhone] = useState('');
  const [billingAddressLine1, setBillingAddressLine1] = useState('');
  const [billingCity, setBillingCity] = useState('');
  const [billingCountry, setBillingCountry] = useState('');
  const [billingPostalCode, setBillingPostalCode] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!firstName.trim() || !lastName.trim() || !email.trim()) {
      setError('First name, last name, and email address are required.');
      return;
    }

    if (phone.trim() && !/^[0-9+\-().\s]*$/.test(phone.trim())) {
      setError('Phone number contains invalid characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await createCustomer({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim().toLowerCase(),
        companyName: companyName.trim() || undefined,
        phone: phone.trim() || undefined,
        billingAddressLine1: billingAddressLine1.trim() || undefined,
        billingCity: billingCity.trim() || undefined,
        billingCountry: billingCountry.trim() || undefined,
        billingPostalCode: billingPostalCode.trim() || undefined,
      });
      onCreated(created);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to create customer account.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AdminModal
      isOpen
      onClose={isSubmitting ? () => {} : onClose}
      title="Add New Customer"
      subtitle="Create an administrative account record for a customer."
      maxWidth="lg"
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
            form="add-customer-form"
            icon={<Plus className="w-4 h-4" />}
            isLoading={isSubmitting}
          >
            Register Customer
          </AdminButton>
        </>
      }
    >
      <form id="add-customer-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800"
          >
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="add-firstName" className={LABEL_CLASS}>
              First Name *
            </label>
            <input
              id="add-firstName"
              type="text"
              required
              maxLength={50}
              placeholder="Alex"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="add-lastName" className={LABEL_CLASS}>
              Last Name *
            </label>
            <input
              id="add-lastName"
              type="text"
              required
              maxLength={50}
              placeholder="Chen"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="add-email" className={LABEL_CLASS}>
              Email Address *
            </label>
            <input
              id="add-email"
              type="email"
              required
              maxLength={150}
              placeholder="alex.chen@freshkitchen.io"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="add-company" className={LABEL_CLASS}>
              Company / Organization
            </label>
            <input
              id="add-company"
              type="text"
              maxLength={120}
              placeholder="Fresh Kitchen Labs Ltd"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="add-phone" className={LABEL_CLASS}>
              Phone Number
            </label>
            <input
              id="add-phone"
              type="tel"
              maxLength={30}
              placeholder="+94 77 123 4567"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="add-address" className={LABEL_CLASS}>
              Billing Street Address
            </label>
            <input
              id="add-address"
              type="text"
              maxLength={150}
              placeholder="100 Commercial Way"
              value={billingAddressLine1}
              onChange={(e) => setBillingAddressLine1(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="add-city" className={LABEL_CLASS}>
              City
            </label>
            <input
              id="add-city"
              type="text"
              maxLength={80}
              placeholder="Colombo"
              value={billingCity}
              onChange={(e) => setBillingCity(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="add-country" className={LABEL_CLASS}>
                Country
              </label>
              <input
                id="add-country"
                type="text"
                maxLength={80}
                placeholder="Sri Lanka"
                value={billingCountry}
                onChange={(e) => setBillingCountry(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="add-postal" className={LABEL_CLASS}>
                Postal Code
              </label>
              <input
                id="add-postal"
                type="text"
                maxLength={30}
                placeholder="00100"
                value={billingPostalCode}
                onChange={(e) => setBillingPostalCode(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>
        </div>

        <p className="text-xs text-gray-500 pt-1">
          For security, no default password is set. You can send a password reset
          email from the customer&apos;s profile so they can set their own
          password.
        </p>
      </form>
    </AdminModal>
  );
};

export const AddCustomerModal: React.FC<AddCustomerModalProps> = ({
  isOpen,
  ...rest
}) => {
  if (!isOpen) return null;
  return <AddCustomerModalContent {...rest} />;
};