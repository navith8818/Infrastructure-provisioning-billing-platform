import { describe, it, expect } from 'vitest';
import { validatePassword, calculatePasswordStrength } from './auth-validation';

describe('auth-validation', () => {
  it('enforces minimum (8) and maximum (128) password length', () => {
    expect(validatePassword('Ab1').isValid).toBe(false);
    expect(validatePassword(`${'Aa1'.repeat(43)}`).isValid).toBe(false);
  });

  it('requires lowercase, uppercase, and numeric characters', () => {
    expect(validatePassword('ALLUPPER123').isValid).toBe(false);
    expect(validatePassword('alllower123').isValid).toBe(false);
    expect(validatePassword('NoDigitsHere').isValid).toBe(false);
    expect(validatePassword('ValidPass1').isValid).toBe(true);
  });

  it('scores password strength accurately from empty to Strong', () => {
    expect(calculatePasswordStrength('').score).toBe(0);
    expect(calculatePasswordStrength('weak').label).toBe('Weak');
    expect(calculatePasswordStrength('StrongPass1!').label).toBe('Strong');
  });
});