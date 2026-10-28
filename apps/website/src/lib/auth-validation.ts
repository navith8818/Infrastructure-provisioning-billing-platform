export interface PasswordStrength {
  score: number;
  label: string;
  color: string;
}

export function calculatePasswordStrength(pwd: string): PasswordStrength {
  if (!pwd) return { score: 0, label: '', color: 'bg-white/10' };
  let score = 0;
  if (pwd.length >= 8) score++;
  if (/[A-Z]/.test(pwd)) score++;
  if (/[0-9]/.test(pwd)) score++;
  if (/[^A-Za-z0-9]/.test(pwd)) score++;

  if (score <= 1) return { score: 1, label: 'Weak', color: 'bg-rose-500' };
  if (score === 2) return { score: 2, label: 'Fair', color: 'bg-amber-500' };
  if (score === 3) return { score: 3, label: 'Good', color: 'bg-[#e8702a]' };
  return { score: 4, label: 'Strong', color: 'bg-emerald-500' };
}