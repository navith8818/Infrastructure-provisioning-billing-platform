import React from "react";
import { CheckIcon } from "./icons";

export interface PasswordRuleState {
  id: string;
  label: string;
  isMet: boolean;
}

interface PasswordRequirementsProps {
  rules: PasswordRuleState[];
  className?: string;
}

export const PasswordRequirements: React.FC<PasswordRequirementsProps> = ({
  rules,
  className = "",
}) => {
  return (
    <div className={`space-y-2 p-3 bg-gray-50/80 rounded-lg border border-gray-100 text-xs ${className}`}>
      <span className="font-semibold text-gray-600 block uppercase tracking-wider text-[10px]">
        Password must contain:
      </span>
      <ul className="space-y-1.5" aria-label="Password requirements">
        {rules.map((rule) => (
          <li
            key={rule.id}
            className={`flex items-center gap-2 transition-colors duration-150 ${
              rule.isMet ? "text-emerald-700 font-medium" : "text-gray-500"
            }`}
          >
            <span
              className={`flex items-center justify-center w-3.5 h-3.5 rounded-full transition-all duration-200 ${
                rule.isMet
                  ? "bg-emerald-600 text-white scale-100"
                  : "bg-gray-200 text-transparent scale-90"
              }`}
            >
              <CheckIcon size={10} />
            </span>
            <span>{rule.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};
