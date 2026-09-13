import React from "react";

interface FormFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  icon?: React.ReactNode;
  error?: string;
  rightElement?: React.ReactNode;
  hint?: string;
}

export const FormField = React.forwardRef<HTMLInputElement, FormFieldProps>(
  (
    {
      id,
      label,
      icon,
      error,
      rightElement,
      hint,
      className = "",
      disabled,
      required,
      ...props
    },
    ref
  ) => {
    const hasError = Boolean(error);
    const errorId = `${id}-error`;
    const hintId = `${id}-hint`;

    return (
      <div className="w-full flex flex-col space-y-1.5 text-left">
        {/* Label & Optional Hint */}
        <div className="flex items-center justify-between">
          <label
            htmlFor={id}
            className="block text-xs font-semibold uppercase tracking-wider text-[#323D41] select-none"
          >
            {label}
            {required && <span className="text-[#F57E20] ml-1" aria-hidden="true">*</span>}
          </label>
          {hint && (
            <span id={hintId} className="text-xs text-gray-400">
              {hint}
            </span>
          )}
        </div>

        {/* Input Wrapper */}
        <div className="relative flex items-center">
          {icon && (
            <div
              className={`absolute left-3.5 pointer-events-none flex items-center justify-center transition-colors duration-150 ${
                hasError
                  ? "text-red-500"
                  : "text-gray-400 peer-focus:text-[#F57E20]"
              }`}
            >
              {icon}
            </div>
          )}

          <input
            ref={ref}
            id={id}
            required={required}
            disabled={disabled}
            aria-invalid={hasError ? "true" : "false"}
            aria-describedby={hasError ? errorId : hint ? hintId : undefined}
            className={`
              w-full h-11 px-3.5 text-sm text-[#111827] bg-[#FFFFFF] rounded-lg border transition-all duration-150
              placeholder:text-gray-400
              ${icon ? "pl-10" : "pl-3.5"}
              ${rightElement ? "pr-11" : "pr-3.5"}
              ${
                hasError
                  ? "border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20"
                  : "border-gray-200 hover:border-gray-300 focus:border-[#F57E20] focus:ring-2 focus:ring-[#F57E20]/20"
              }
              focus:outline-none
              disabled:opacity-50 disabled:bg-gray-50 disabled:cursor-not-allowed
              ${className}
            `}
            {...props}
          />

          {rightElement && (
            <div className="absolute right-3 flex items-center justify-center">
              {rightElement}
            </div>
          )}
        </div>

        {/* Animated Inline Error */}
        <div
          id={errorId}
          role="alert"
          aria-live="polite"
          className={`overflow-hidden transition-all duration-200 ease-out ${
            hasError ? "max-h-12 opacity-100 mt-1" : "max-h-0 opacity-0"
          }`}
        >
          {error && (
            <p className="text-xs font-medium text-red-600 flex items-center gap-1.5">
              <span className="w-1 h-1 rounded-full bg-red-600 inline-block" />
              {error}
            </p>
          )}
        </div>
      </div>
    );
  }
);

FormField.displayName = "FormField";
