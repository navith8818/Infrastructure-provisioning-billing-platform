export interface PasswordStrength {
  score: number;
  label: string;
  color: string;
}

export interface PasswordRequirements {
  minLength: boolean;
  maxLength: boolean;
  hasUppercase: boolean;
  hasLowercase: boolean;
  hasNumber: boolean;
  hasSpecialChar: boolean;
}

export const PASSWORD_COMPLEXITY_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/;

export function getPasswordRequirements(pwd: string): PasswordRequirements {
  return {
    minLength: pwd.length >= 8,
    maxLength: pwd.length <= 128,
    hasUppercase: /[A-Z]/.test(pwd),
    hasLowercase: /[a-z]/.test(pwd),
    hasNumber: /\d/.test(pwd),
    hasSpecialChar: /[@$!%*?&]/.test(pwd),
  };
}

export function validatePassword(pwd: string): { isValid: boolean; error: string | null } {
  if (pwd.length < 8) {
    return { isValid: false, error: 'Password must be at least 8 characters long.' };
  }
  if (pwd.length > 128) {
    return { isValid: false, error: 'Password must not exceed 128 characters.' };
  }
  if (!/(?=.*[a-z])/.test(pwd)) {
    return { isValid: false, error: 'Password must contain at least one lowercase letter.' };
  }
  if (!/(?=.*[A-Z])/.test(pwd)) {
    return { isValid: false, error: 'Password must contain at least one uppercase letter.' };
  }
  if (!/(?=.*\d)/.test(pwd)) {
    return { isValid: false, error: 'Password must contain at least one number.' };
  }
  if (!/(?=.*[@$!%*?&])/.test(pwd)) {
    return { isValid: false, error: 'Password must contain at least one special character (@$!%*?&).' };
  }
  return { isValid: true, error: null };
}

export function calculatePasswordStrength(pwd: string): PasswordStrength {

  if (!pwd) return { score: 0, label: '', color: 'bg-white/10' };

  const reqs = getPasswordRequirements(pwd);

  let score = 0;
  
  if (reqs.minLength) score++;
  if (reqs.hasUppercase && reqs.hasLowercase) score++;
  if (reqs.hasNumber) score++;
  if (reqs.hasSpecialChar) score++;

  if (score <= 1) return { score: 1, label: 'Weak', color: 'bg-rose-500' };
  if (score === 2) return { score: 2, label: 'Fair', color: 'bg-amber-500' };
  if (score === 3) return { score: 3, label: 'Good', color: 'bg-[#e8702a]' };
  
  return { score: 4, label: 'Strong', color: 'bg-emerald-500' };
}