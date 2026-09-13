import React from "react";

interface PasswordStrengthMeterProps {
  score: number; // 0 to 4
}

export const PasswordStrengthMeter: React.FC<PasswordStrengthMeterProps> = ({ score }) => {
  // Determine segment colors based on overall score
  const getSegmentColor = (segmentIndex: number) => {
    if (segmentIndex >= score) {
      return "bg-gray-200";
    }

    switch (score) {
      case 1:
        return "bg-rose-500";
      case 2:
        return "bg-amber-500";
      case 3:
        return "bg-[#F57E20]";
      case 4:
        return "bg-emerald-600";
      default:
        return "bg-gray-200";
    }
  };

  const getLabel = () => {
    switch (score) {
      case 1:
        return "Weak password";
      case 2:
        return "Fair password";
      case 3:
        return "Good password";
      case 4:
        return "Strong password";
      default:
        return "";
    }
  };

  return (
    <div className="w-full space-y-1.5 py-1" aria-live="polite">
      {/* 4 slim segmented bars */}
      <div className="flex gap-1.5 h-1.5 w-full">
        {[0, 1, 2, 3].map((index) => (
          <div
            key={index}
            className={`flex-1 rounded-full transition-all duration-300 ease-out ${getSegmentColor(
              index
            )}`}
          />
        ))}
      </div>

      {score > 0 && (
        <div className="flex justify-end">
          <span className="text-[11px] font-medium text-gray-500 transition-opacity duration-200">
            {getLabel()}
          </span>
        </div>
      )}
    </div>
  );
};
