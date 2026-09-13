import React from "react";
import { AlertCircleIcon } from "./icons";

interface FormErrorProps {
  message?: string | null;
  onDismiss?: () => void;
  className?: string;
}

export const FormError: React.FC<FormErrorProps> = ({
  message,
  onDismiss,
  className = "",
}) => {
  const isVisible = Boolean(message);

  return (
    <div
      role="alert"
      aria-live="polite"
      className={`overflow-hidden transition-all duration-200 ease-out ${
        isVisible ? "max-h-24 opacity-100 mb-4" : "max-h-0 opacity-0 mb-0 pointer-events-none"
      } ${className}`}
    >
      {message && (
        <div className="flex items-start gap-3 p-3.5 rounded-lg bg-rose-50 border border-rose-200/80 text-rose-800 text-xs shadow-xs">
          <div className="text-rose-600 shrink-0 mt-0.5">
            <AlertCircleIcon size={16} />
          </div>
          <div className="flex-1 font-medium leading-relaxed">
            {message}
          </div>
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss error notification"
              className="text-rose-400 hover:text-rose-700 transition-colors p-0.5 -mr-1"
            >
              &times;
            </button>
          )}
        </div>
      )}
    </div>
  );
};
