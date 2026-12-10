import React from 'react';
import { PasswordStrength, getPasswordRequirements } from '@/lib/auth-validation';

interface PasswordStrengthMeterProps {
  strength: PasswordStrength;
  value: string;
  showRequirements?: boolean;
}

export const PasswordStrengthMeter: React.FC<PasswordStrengthMeterProps> = ({
  strength,
  value,
  showRequirements = true,
}) => {
  if (!value) return null;

  const reqs = getPasswordRequirements(value);

const criteria = [
  { label: '8+ characters', met: reqs.minLength },
  { label: 'One uppercase letter (A-Z)', met: reqs.hasUppercase },
  { label: 'One lowercase letter (a-z)', met: reqs.hasLowercase },
  { label: 'One number (0-9)', met: reqs.hasNumber },
  { label: 'Special character (@$!%*?&)', met: reqs.hasSpecialChar },
];

  return (
    <div id="password-rules" className="mt-2.5 space-y-2">
      {/* Strength Bar */}
      <div className="space-y-1">
        <div className="flex items-center gap-1.5">
          {[1, 2, 3, 4].map((step) => (
            <div
              key={step}
              className={`h-1 flex-1 rounded-full transition-all duration-300 ${
                step <= strength.score ? strength.color : 'bg-white/10'
              }`}
            />
          ))}
        </div>
        <span className="text-[11px] text-white/45 block">
          Strength: <span className="font-medium text-white/80">{strength.label}</span>
        </span>
      </div>

      {/* Criteria Breakdown (plain text, no dots or ticks) */}
      {showRequirements && (
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1 pt-1">
          {criteria.map((item) => (
            <li
              key={item.label}
              className={`text-[11px] transition-colors ${
                item.met ? 'text-white/85' : 'text-white/35'
              }`}
            >
              {item.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};