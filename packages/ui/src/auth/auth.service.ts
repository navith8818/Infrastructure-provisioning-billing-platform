import { AuthError, AuthResponse, AuthUser, LoginCredentials, RegisterData } from "./auth.types";


declare const process: { env?: Record<string, string | undefined> } | undefined;

/**
 * Service client for Authentication API.
 * Communicates with the NestJS API endpoints:
 * - POST /auth/login
 * - POST /auth/register
 * - POST /auth/logout
 * - GET  /auth/me
 *
 * Security UX Note:
 * Passwords and raw tokens are never written to localStorage or plain storage.
 * In a production setup, sessions use httpOnly, Secure, SameSite cookies or in-memory tokens.
 */
class AuthService {
  private baseUrl: string;

  constructor() {
    this.baseUrl =
      typeof process !== "undefined" && process?.env?.NEXT_PUBLIC_API_URL
        ? process.env.NEXT_PUBLIC_API_URL
        : "http://localhost:4000";
  }

  /**
   * Log in user
   */
  async login(credentials: LoginCredentials): Promise<AuthResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: credentials.email.trim().toLowerCase(),
          password: credentials.password,
          rememberMe: !!credentials.rememberMe,
        }),
      });

      if (!response.ok) {
        let errorData: any = null;
        try {
          errorData = await response.json();
        } catch {
          // Response was not JSON
        }

        if (response.status === 401 || response.status === 400) {
          // Never reveal if email exists vs password wrong (prevent account enumeration)
          const error: AuthError = {
            message: "Invalid email or password.",
            code: "INVALID_CREDENTIALS",
          };
          throw error;
        }

        if (response.status === 429) {
          const error: AuthError = {
            message: "Too many login attempts. Please try again in a few minutes.",
            code: "VALIDATION_ERROR",
          };
          throw error;
        }

        const error: AuthError = {
          message: errorData?.message || "Authentication service temporarily unavailable. Please try again.",
          code: "SERVER_ERROR",
        };
        throw error;
      }

      return await response.json();
    } catch (err: any) {
      if (err?.code) {
        throw err;
      }
      // Check if network failed or server offline
      // For seamless local UI preview when NestJS isn't running yet, we check connectivity:
      const isConnectionError =
        err?.name === "TypeError" ||
        err?.message?.includes("fetch") ||
        err?.message?.includes("Failed to fetch") ||
        err?.message?.includes("NetworkError");

      if (isConnectionError) {
        // We will simulate response for local UI development only if explicitly enabled
        // Otherwise throw a user-friendly network error
        const isOfflineDemo = typeof window !== "undefined" && window.location.hostname === "localhost";
        if (isOfflineDemo && typeof process !== "undefined" && process?.env?.NEXT_PUBLIC_ENABLE_MOCK_AUTH === "true") {
          return this.simulateDemoLogin(credentials);
        }

        const networkErr: AuthError = {
          message: "Unable to connect to the authentication server. Please check your connection.",
          code: "NETWORK_ERROR",
        };
        throw networkErr;
      }

      const genericErr: AuthError = {
        message: err?.message || "An unexpected error occurred. Please try again.",
        code: "SERVER_ERROR",
      };
      throw genericErr;
    }
  }

  /**
   * Register new user
   */
  async register(data: RegisterData): Promise<AuthResponse> {
    try {
      // Split full name into first and last name for backend compatibility
      const nameParts = data.fullName.trim().split(/\s+/);
      const firstName = nameParts[0] || "";
      const lastName = nameParts.slice(1).join(" ") || nameParts[0] || "";

      const response = await fetch(`${this.baseUrl}/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          firstName,
          lastName,
          email: data.email.trim().toLowerCase(),
          password: data.password,
          termsAccepted: data.termsAccepted,
        }),
      });

      if (!response.ok) {
        let errorData: any = null;
        try {
          errorData = await response.json();
        } catch {
          // not JSON
        }

        if (response.status === 409) {
          const error: AuthError = {
            message: "An account with this email already exists.",
            code: "USER_EXISTS",
          };
          throw error;
        }

        if (response.status === 400) {
          const error: AuthError = {
            message: errorData?.message || "Invalid registration information.",
            code: "VALIDATION_ERROR",
            fieldErrors: errorData?.errors,
          };
          throw error;
        }

        const error: AuthError = {
          message: "Unable to create account at this time. Please try again later.",
          code: "SERVER_ERROR",
        };
        throw error;
      }

      return await response.json();
    } catch (err: any) {
      if (err?.code) {
        throw err;
      }

      const isConnectionError =
        err?.name === "TypeError" ||
        err?.message?.includes("fetch") ||
        err?.message?.includes("Failed to fetch") ||
        err?.message?.includes("NetworkError");

      if (isConnectionError) {
        const isOfflineDemo = typeof window !== "undefined" && window.location.hostname === "localhost";
        if (isOfflineDemo && typeof process !== "undefined" && process?.env?.NEXT_PUBLIC_ENABLE_MOCK_AUTH === "true") {
          return this.simulateDemoRegister(data);
        }

        const networkErr: AuthError = {
          message: "Network error: unable to reach registration server.",
          code: "NETWORK_ERROR",
        };
        throw networkErr;
      }

      const genericErr: AuthError = {
        message: err?.message || "Failed to create account.",
        code: "SERVER_ERROR",
      };
      throw genericErr;
    }
  }

  /**
   * Log out session
   */
  async logout(): Promise<void> {
    try {
      await fetch(`${this.baseUrl}/auth/logout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
    } catch {
      // Proceed even if network fails
    }
  }

  /**
   * Retrieve current authenticated user profile
   */
  async getMe(): Promise<AuthUser | null> {
    try {
      const response = await fetch(`${this.baseUrl}/auth/me`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });

      if (!response.ok) return null;
      return await response.json();
    } catch {
      return null;
    }
  }

  private simulateDemoLogin(credentials: LoginCredentials): Promise<AuthResponse> {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        if (credentials.email.includes("error")) {
          reject({
            message: "Invalid email or password.",
            code: "INVALID_CREDENTIALS",
          });
          return;
        }
        resolve({
          user: {
            id: "usr_mock_12345",
            email: credentials.email,
            firstName: "Alex",
            lastName: "Vance",
            role: "CUSTOMER",
            createdAt: new Date().toISOString(),
          },
        });
      }, 700);
    });
  }

  private simulateDemoRegister(data: RegisterData): Promise<AuthResponse> {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        if (data.email.includes("exists")) {
          reject({
            message: "An account with this email already exists.",
            code: "USER_EXISTS",
          });
          return;
        }
        const nameParts = data.fullName.trim().split(/\s+/);
        resolve({
          user: {
            id: "usr_mock_67890",
            email: data.email,
            firstName: nameParts[0] || "User",
            lastName: nameParts.slice(1).join(" ") || "",
            role: "CUSTOMER",
            createdAt: new Date().toISOString(),
          },
        });
      }, 800);
    });
  }
}

export const authService = new AuthService();
