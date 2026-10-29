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
    { label: 'One special character (@$!%*?&)', met: reqs.hasSpecialChar },
  ];

  return (
    <div id="password-rules" className="mt-2 space-y-2">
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
        <span className="text-[10px] text-white/40 block">
          Strength: <span className="font-semibold text-white/70">{strength.label}</span>
        </span>
      </div>

      {/* Criteria Breakdown */}
      {showRequirements && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 pt-1.5 border-t border-white/5">
          {criteria.map((item) => (
            <div
              key={item.label}
              className={`flex items-center gap-1.5 text-[10px] transition-colors ${
                item.met ? 'text-emerald-400' : 'text-white/40'
              }`}
            >
              <span
                className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[8px] font-bold ${
                  item.met
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : 'bg-white/5 text-white/30'
                }`}
              >
                {item.met ? '✓' : '•'}
              </span>
              <span>{item.label}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};