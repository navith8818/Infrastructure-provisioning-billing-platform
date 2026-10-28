import React from 'react';
import { PasswordStrength } from '@/lib/auth-validation';

interface PasswordStrengthMeterProps {
  strength: PasswordStrength;
  value: string;
}

export const PasswordStrengthMeter: React.FC<PasswordStrengthMeterProps> = ({
  strength,
  value,
}) => {
  if (!value) return null;

  return (
    <div className="mt-2 space-y-1">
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
  );
};
