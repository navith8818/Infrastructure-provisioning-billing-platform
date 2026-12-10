export interface RegisterRequest {
  fullName: string;
  email: string;
  password: string;
  verificationProofToken: string;
}

export interface SendOtpResponse {
  message: string;
  cooldownSeconds: number;
}

export interface VerifyOtpResponse {
  verified: boolean;
  verificationProofToken: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken?: string;
}

export interface RegisterResponse {
  accessToken?: string;
  refreshToken?: string;
  data?: {
    user?: any;
    tokens?: AuthTokens;
  };
}

export interface LoginResponse {
  accessToken: string;
}

export interface UserProfile {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL;

export async function sendRegistrationOtp(email: string): Promise<SendOtpResponse> {
  const response = await fetch(`${API_BASE_URL}/auth/register/send-otp`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-Client-Version': '2.0.0',
    },
    body: JSON.stringify({ email: email.trim().toLowerCase() }),
  });

  const data = await response.json();

  if (!response.ok) {
    let errorMsg = 'Unable to send verification code. Please try again.';
    if (Array.isArray(data.message)) {
      errorMsg = data.message.join('. ');
    } else if (data.message) {
      errorMsg = data.message;
    }
    throw new Error(errorMsg);
  }

  return data;
}

export async function verifyRegistrationOtp(
  email: string,
  otp: string,
): Promise<VerifyOtpResponse> {
  const response = await fetch(`${API_BASE_URL}/auth/register/verify-otp`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-Client-Version': '2.0.0',
    },
    body: JSON.stringify({
      email: email.trim().toLowerCase(),
      otp: otp.trim(),
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    let errorMsg = 'Invalid or expired verification code.';
    if (Array.isArray(data.message)) {
      errorMsg = data.message.join('. ');
    } else if (data.message) {
      errorMsg = data.message;
    }
    throw new Error(errorMsg);
  }

  return data;
}

export async function registerCustomer(payload: RegisterRequest): Promise<RegisterResponse> {
  const nameParts = payload.fullName.trim().split(' ');
  const firstName = nameParts[0] || 'Customer';
  const lastName = nameParts.slice(1).join(' ') || firstName;

  // NestJS RegisterDto requires: firstName, lastName, email, password
    const requestBody = {
    firstName,
    lastName,
    email: payload.email.trim().toLowerCase(),
    password: payload.password,
    verificationProofToken: payload.verificationProofToken,
  };

  const response = await fetch(`${API_BASE_URL}/auth/register`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'X-Client-Version': '2.0.0',
    },
    body: JSON.stringify(requestBody),
  });

  const data = await response.json();

  if (!response.ok) {
    let errorMsg = 'Registration failed. Please check your details.';
    if (Array.isArray(data.message)) {
      errorMsg = data.message.join('. ');
    } else if (data.message) {
      errorMsg = data.message;
    }
    throw new Error(errorMsg);
  }

  if (typeof document !== 'undefined') {
    document.cookie = 'ss_auth=1; path=/; max-age=604800; SameSite=Lax';
  }
  return data;

}

export async function loginCustomer(payload: LoginRequest): Promise<LoginResponse> {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    credentials: 'include', // Sends/receives HttpOnly refresh token cookie
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'X-Client-Version': '2.0.0',
    },
    body: JSON.stringify({
      email: payload.email.trim().toLowerCase(),
      password: payload.password,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    let errorMsg = 'Invalid email or password.';
    if (Array.isArray(data.message)) {
      errorMsg = data.message.join('. ');
    } else if (data.message) {
      errorMsg = data.message;
    }
    throw new Error(errorMsg);
  }

  if (typeof document !== 'undefined') {
    document.cookie = 'ss_auth=1; path=/; max-age=604800; SameSite=Lax';
  }
  return data;

}

// Function to refresh the access token on app load or token expiry (fast-fail timeout)
export async function refreshAccessToken(): Promise<string | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000); // 2s max

    const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!response.ok) {
      if (typeof document !== 'undefined') {
        document.cookie = 'ss_auth=; path=/; max-age=0; SameSite=Lax';
      }
      return null;
    }
    const data = await response.json();
    if (data.accessToken && typeof document !== 'undefined') {
      document.cookie = 'ss_auth=1; path=/; max-age=604800; SameSite=Lax';
    }
    return data.accessToken || null;


  } catch {
    return null;
  }
}

// Fetch current user details using in-memory access token
export async function getCurrentUser(token: string): Promise<UserProfile | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000);

    const response = await fetch(`${API_BASE_URL}/auth/me`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      credentials: 'include',
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!response.ok) return null;
    return response.json();
  } catch {
    return null;
  }
}

// Call backend logout endpoint (clears HttpOnly cookie & invalidates DB session)
export async function logoutUser(): Promise<void> {
  // Instantly clear the client session cookie
  if (typeof document !== 'undefined') {
    document.cookie = 'ss_auth=; path=/; max-age=0; SameSite=Lax';
  }
  try {
    await fetch(`${API_BASE_URL}/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    });
  } catch (error) {
    console.error('Logout error:', error);
  }
}

export interface VerifyResetOtpResponse {
  verified: boolean;
  resetProofToken: string;
}

export interface ResetPasswordResponse {
  message: string;
}

export async function sendPasswordResetOtp(email: string): Promise<SendOtpResponse> {
  const response = await fetch(`${API_BASE_URL}/auth/forgot-password/send-otp`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-Client-Version': '2.0.0',
    },
    body: JSON.stringify({ email: email.trim().toLowerCase() }),
  });

  const data = await response.json();

  if (!response.ok) {
    let errorMsg = 'Unable to send reset code. Please try again.';
    if (Array.isArray(data.message)) {
      errorMsg = data.message.join('. ');
    } else if (data.message) {
      errorMsg = data.message;
    }
    throw new Error(errorMsg);
  }

  return data;
}

export async function verifyPasswordResetOtp(
  email: string,
  otp: string,
): Promise<VerifyResetOtpResponse> {
  const response = await fetch(`${API_BASE_URL}/auth/forgot-password/verify-otp`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-Client-Version': '2.0.0',
    },
    body: JSON.stringify({
      email: email.trim().toLowerCase(),
      otp: otp.trim(),
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    let errorMsg = 'Invalid or expired reset code.';
    if (Array.isArray(data.message)) {
      errorMsg = data.message.join('. ');
    } else if (data.message) {
      errorMsg = data.message;
    }
    throw new Error(errorMsg);
  }

  return data;
}

export async function resetPassword(payload: {
  email: string;
  resetProofToken: string;
  newPassword: string;
}): Promise<ResetPasswordResponse> {
  const response = await fetch(`${API_BASE_URL}/auth/forgot-password/reset`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-Client-Version': '2.0.0',
    },
    body: JSON.stringify({
      email: payload.email.trim().toLowerCase(),
      resetProofToken: payload.resetProofToken,
      newPassword: payload.newPassword,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    let errorMsg = 'Unable to reset password. Please try again.';
    if (Array.isArray(data.message)) {
      errorMsg = data.message.join('. ');
    } else if (data.message) {
      errorMsg = data.message;
    }
    throw new Error(errorMsg);
  }

  return data;
}

export async function loginWithGoogle(credential: string): Promise<LoginResponse> {
  const isJwt = credential.split('.').length === 3;
  const bodyPayload = isJwt ? { idToken: credential } : { accessToken: credential };

  const response = await fetch(`${API_BASE_URL}/auth/google`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-Client-Version': '2.0.0',
    },
    body: JSON.stringify(bodyPayload),
  });

  const data = await response.json();

  if (!response.ok) {
    let errorMsg = 'Google sign-in failed. Please try again.';
    if (Array.isArray(data.message)) {
      errorMsg = data.message.join('. ');
    } else if (data.message) {
      errorMsg = data.message;
    }
    throw new Error(errorMsg);
  }

  if (typeof document !== 'undefined') {
    document.cookie = 'ss_auth=1; path=/; max-age=604800; SameSite=Lax';
  }
  return data;
}