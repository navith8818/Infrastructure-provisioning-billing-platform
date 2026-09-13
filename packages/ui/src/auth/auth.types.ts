export interface LoginCredentials {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface RegisterData {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  termsAccepted: boolean;
}

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'ADMIN' | 'CUSTOMER';
  createdAt: string;
}

export interface AuthResponse {
  user: AuthUser;
  accessToken?: string;
  expiresIn?: number;
}

export interface AuthError {
  message: string;
  code?: 'INVALID_CREDENTIALS' | 'USER_EXISTS' | 'NETWORK_ERROR' | 'SERVER_ERROR' | 'VALIDATION_ERROR';
  fieldErrors?: Record<string, string>;
}

export interface PasswordRule {
  id: string;
  label: string;
  validator: (password: string) => boolean;
}

export interface PasswordStrength {
  score: number; // 0 to 4
  label: 'Weak' | 'Fair' | 'Good' | 'Strong';
  colorClass: string;
  rulesSatisfied: Record<string, boolean>;
}
