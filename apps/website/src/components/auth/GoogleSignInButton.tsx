'use client';

import React from 'react';
import { GoogleOAuthProvider, useGoogleLogin } from '@react-oauth/google';
import { Loader2 } from 'lucide-react';

interface GoogleSignInButtonProps {
  onSuccessToken: (token: string) => void | Promise<void>;
  onErrorMessage: (message: string) => void;
  isLoading?: boolean;
  text?: 'continue_with' | 'signin_with' | 'signup_with';
}

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';

const LABEL_MAP: Record<NonNullable<GoogleSignInButtonProps['text']>, string> = {
  continue_with: 'Continue with Google',
  signin_with: 'Sign in with Google',
  signup_with: 'Sign up with Google',
};

const GoogleButtonInner: React.FC<GoogleSignInButtonProps> = ({
  onSuccessToken,
  onErrorMessage,
  isLoading = false,
  text = 'continue_with',
}) => {
  const triggerGoogleLogin = useGoogleLogin({
    onSuccess: (tokenResponse) => {
      if (!tokenResponse.access_token) {
        onErrorMessage('Google did not return a valid credential. Please try again.');
        return;
      }
      onSuccessToken(tokenResponse.access_token);
    },
    onError: () => {
      onErrorMessage('Google sign-in was cancelled or failed.');
    },
    scope: 'openid email profile',
  });

  return (
    <div className="mb-6 w-full">
      <button
        type="button"
        onClick={() => triggerGoogleLogin()}
        disabled={isLoading}
        className="w-full h-[42px] flex items-center justify-center gap-2.5 rounded-full bg-[#0b0b0e] border border-white/10 hover:border-white/20 hover:bg-[#16161c] text-white text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isLoading ? (
          <>
            <Loader2 size={15} className="animate-spin text-[#e8702a]" />
            <span>Signing in with Google...</span>
          </>
        ) : (
          <>
            <img
              src="/assets/icons/google.png"
              alt=""
              width={16}
              height={16}
              className="w-4 h-4 shrink-0 object-contain"
            />
            <span>{LABEL_MAP[text]}</span>
          </>
        )}
      </button>
    </div>
  );
};

export const GoogleSignInButton: React.FC<GoogleSignInButtonProps> = (props) => {
  if (!GOOGLE_CLIENT_ID) {
    return null;
  }

  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <GoogleButtonInner {...props} />
    </GoogleOAuthProvider>
  );
};