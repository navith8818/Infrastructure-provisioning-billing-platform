// apps/customer-portal/src/components/profile/NotificationsSection.tsx
'use client';

import React, { useState } from 'react';
import {
  Bell,
  CalendarClock,
  CreditCard,
  Info,
  LifeBuoy,
  Loader2,
  Mail,
  Server,
  ShieldAlert,
} from 'lucide-react';
import { useAccount } from '@/context/AccountContext';
import { useToast } from '@/components/ui/Toast';
import { updateCustomerNotificationPreferences } from '@/lib/profile-api';
import type { CustomerNotificationPreferences } from '@/types/account';

type PreferenceKey = keyof CustomerNotificationPreferences;

interface PreferenceCardConfig {
  key: PreferenceKey;
  title: string;
  description: string;
  enabledHint: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PREFERENCE_CARDS: PreferenceCardConfig[] = [
  {
    key: 'emailAccountSecurity',
    title: 'Account & Security Alerts',
    description:
      'Email notices for password changes, important profile updates, and unusual session events.',
    enabledHint: 'Priority Security Email',
    icon: ShieldAlert,
  },
  {
    key: 'emailBillingInvoices',
    title: 'Orders, Invoices & Payments',
    description:
      'Order confirmations, newly generated invoices, and payment success or failure notifications.',
    enabledHint: 'Billing Receipts Active',
    icon: CreditCard,
  },
  {
    key: 'emailServiceProvisioning',
    title: 'Hosting Provisioning & Status',
    description:
      'Updates when hosting provisioning succeeds or fails, services activate, or suspensions occur.',
    enabledHint: 'Infrastructure Alerts',
    icon: Server,
  },
  {
    key: 'emailRenewalReminders',
    title: 'Renewal Reminders',
    description:
      'Advance reminders before your hosting plans and subscriptions come up for renewal.',
    enabledHint: 'Upcoming Renewal Alerts',
    icon: CalendarClock,
  },
  {
    key: 'emailSupportTickets',
    title: 'Support Ticket Replies',
    description:
      'Instant email updates whenever a support agent replies to or updates your open tickets.',
    enabledHint: 'Ticket Updates Active',
    icon: LifeBuoy,
  },
  {
    key: 'emailWeeklyDigest',
    title: 'Weekly Hosting Digest',
    description:
      'Optional weekly summary of your hosting accounts, billing overview, and portal activity.',
    enabledHint: 'Delivered Weekly',
    icon: Mail,
  },
  {
    key: 'inAppNotifications',
    title: 'In-App Portal Notifications',
    description:
      'Show real-time alerts in the Customer Portal top notification bell feed across modules.',
    enabledHint: 'Bell Feed Enabled',
    icon: Bell,
  },
];

export const NotificationsSection: React.FC = () => {
  const { customerProfile, applyProfileResponse } = useAccount();
  const { toast } = useToast();
  const [savingKey, setSavingKey] = useState<PreferenceKey | null>(null);

  const prefs: CustomerNotificationPreferences =
    customerProfile?.notificationPreferences ?? {
      emailAccountSecurity: true,
      emailBillingInvoices: true,
      emailServiceProvisioning: true,
      emailRenewalReminders: true,
      emailSupportTickets: true,
      emailWeeklyDigest: false,
      inAppNotifications: true,
    };

  const handleToggle = async (card: PreferenceCardConfig) => {
    if (!customerProfile || savingKey !== null) return;

    const nextValue = !prefs[card.key];
    setSavingKey(card.key);

    try {
      const updatedPrefs = await updateCustomerNotificationPreferences({
        [card.key]: nextValue,
      });

      applyProfileResponse({
        ...customerProfile,
        notificationPreferences: updatedPrefs,
      });

      toast(
        'Preference Saved',
        `${card.title} ${nextValue ? 'enabled' : 'muted'}.`,
        'success',
      );
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Failed to update notification preference.';
      toast('Update Failed', message, 'error');
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <div className="rounded-3xl border border-gray-200/80 bg-white p-5 sm:p-6 shadow-xs space-y-5">
      <div className="pb-4 border-b border-gray-100 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-gray-900 tracking-tight">
            Notification Preferences
          </h3>
          <p className="text-xs text-gray-500">
            Control which email alerts and in-app notifications Server Salad Cloud delivers to your account
          </p>
        </div>
      </div>

      {/* Responsive Notification Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {PREFERENCE_CARDS.map((card) => {
          const Icon = card.icon;
          const isEnabled = prefs[card.key];
          const isSaving = savingKey === card.key;

          return (
            <div
              key={card.key}
              className="p-4 rounded-2xl bg-gray-50/70 border border-gray-200/70 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-[#fcf5f1] border border-[#e8702a]/20 flex items-center justify-center text-[#e8702a]">
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-gray-900">
                    {card.title}
                  </p>
                  <p className="text-[11px] text-gray-500 mt-1 leading-relaxed">
                    {card.description}
                  </p>
                </div>
              </div>

              <div className="pt-2.5 border-t border-gray-200/60 flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-gray-500 truncate">
                  {isEnabled ? card.enabledHint : 'Channel Muted'}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isEnabled}
                  disabled={savingKey !== null}
                  onClick={() => handleToggle(card)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0 disabled:opacity-60 ${
                    isEnabled
                      ? 'bg-[#fcf5f1] text-[#e8702a] border border-[#e8702a]/30 hover:bg-[#f9ece4]'
                      : 'bg-gray-200 text-gray-600 border border-gray-300 hover:bg-gray-300/70'
                  }`}
                >
                  {isSaving && <Loader2 className="w-3 h-3 animate-spin" />}
                  <span>{isEnabled ? 'Enabled' : 'Disabled'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Mandatory Transactional Email Notice */}
      <div className="rounded-2xl bg-gray-50 border border-gray-200/70 px-4 py-3 flex items-start gap-2.5 text-[11px] text-gray-600">
        <Info className="w-4 h-4 text-[#e8702a] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          Mandatory security and verification emails (such as email verification
          OTPs and password reset codes) are always delivered regardless of the
          preferences above to keep your account protected.
        </p>
      </div>
    </div>
  );
};