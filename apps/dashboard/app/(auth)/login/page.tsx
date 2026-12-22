'use client';

import React, { useEffect, useState, useMemo, Suspense, useRef } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, ShieldCheck, Lock, ArrowLeft } from 'lucide-react';
import { getWebAuthStore } from '../../../lib/auth-store';
import { API_BASE_URL, refreshToken } from '../../../lib/api';
import { validateSafeRedirectPath } from '../../../lib/auth-helpers';
import { useCurrentUser } from '../../../hooks/useCurrentUser';
import { QueryClientProvider } from '@tanstack/react-query';
import { getQueryClient } from '../../../lib/query-client';
import {
  CampusSkylineSilhouette,
  NstPixelLogo,
  PixelCloud,
} from '../../../components/nst/PixelArt';

const SUPPORT_EMAIL = 'support@nstsdc.com';

interface AuthErrorInfo {
  badge: string;
  title: string;
  message: string;
  detail: string;
  canContactCoordinator: boolean;
}

function resolveAuthError(errorCode: string | null): AuthErrorInfo | null {
  if (!errorCode) return null;
  const normalized = errorCode.trim().toUpperCase();

  if (
    normalized === 'INSTITUTIONAL_DOMAIN_NOT_ALLOWED' ||
    normalized === 'DOMAIN_NOT_ALLOWED' ||
    normalized === 'INVALID_DOMAIN'
  ) {
    return {
      badge: 'RESTRICTED DOMAIN',
      title: 'Institutional Domain Required',
      message: 'NST Events is restricted to institutional accounts.',
      detail:
        'Please sign in with your official @adypu.edu.in (students) or @newtonschool.co (faculty/staff) Google account.',
      canContactCoordinator: false,
    };
  }

  if (
    normalized === 'STUDENT_ACCESS_NOT_AUTHORIZED' ||
    normalized === 'STUDENT_NOT_AUTHORIZED' ||
    normalized === 'NOT_ENROLLED'
  ) {
    return {
      badge: 'DIRECTORY STATUS',
      title: 'Not Enrolled in Directory',
      message: 'Account recognized, but not active in the NST Student Directory.',
      detail:
        'Contact your academic coordinator to verify your enrollment before accessing the portal.',
      canContactCoordinator: true,
    };
  }

  if (normalized === 'ACCESS_DENIED') {
    return {
      badge: 'CANCELLED',
      title: 'Google Sign-In Cancelled',
      message: 'Authentication was cancelled or permissions were not granted.',
      detail: 'Please approve the requested permissions to sign in to the portal.',
      canContactCoordinator: false,
    };
  }

  return {
    badge: 'AUTH FAILED',
    title: 'Authentication Failed',
    message: 'Unable to verify your institutional credentials.',
    detail:
      'Use an active @adypu.edu.in or @newtonschool.co Google account. If your browser defaulted to a personal account, switch accounts and retry.',
    canContactCoordinator: true,
  };
}

function GoogleIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg suppressHydrationWarning className={`shrink-0 ${className}`} viewBox="0 0 24 24">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
    </svg>
  );
}

function getLoginRedirectDestination(searchParams: URLSearchParams): string | null {
  const candidate =
    searchParams.get('return_to') ||
    searchParams.get('returnTo') ||
    searchParams.get('redirectTo') ||
    searchParams.get('redirect');
  return validateSafeRedirectPath(candidate);
}

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const store = getWebAuthStore();
  const [isLoading, setIsLoading] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);
  const [isDismissed, setIsDismissed] = useState(false);
  const [prevErrorParam, setPrevErrorParam] = useState<string | null>(searchParams.get('error'));
  const lastLoginClickRef = useRef<number>(0);

  const { data: currentUser, isLoading: isUserLoading } = useCurrentUser();

  const errorParam = searchParams.get('error');
  if (errorParam !== prevErrorParam) {
    setPrevErrorParam(errorParam);
    setIsDismissed(false);
    if (isLoading) setIsLoading(false);
  }

  const authError = useMemo(() => {
    if (!errorParam || isDismissed) return null;
    return resolveAuthError(errorParam);
  }, [errorParam, isDismissed]);

  useEffect(() => {
    const handleResetLoading = () => {
      if (Date.now() - lastLoginClickRef.current < 500) return;
      setIsLoading(false);
    };
    window.addEventListener('focus', handleResetLoading);
    window.addEventListener('pageshow', () => setIsLoading(false));
    return () => window.removeEventListener('focus', handleResetLoading);
  }, []);

  useEffect(() => {
    if (!store.accessToken && typeof document !== 'undefined' && document.cookie.includes('user_role=')) {
      refreshToken()
        .then((res) => {
          if (res.status === 'SUCCESS' && res.token) {
            store.setAccessToken(res.token);
          }
        })
        .catch(() => {});
    }
  }, [store]);

  useEffect(() => {
    if (store.accessToken) {
      if (isUserLoading) return;
      let returnTo = getLoginRedirectDestination(searchParams);
      if ((!returnTo || returnTo === '/dashboard') && typeof window !== 'undefined') {
        const stored = window.sessionStorage.getItem('return_to');
        const safeStored = validateSafeRedirectPath(stored);
        if (safeStored) returnTo = safeStored;
      }

      const userRole =
        currentUser?.global_role ||
        (typeof document !== 'undefined'
          ? document.cookie.split('; ').find((row) => row.startsWith('user_role='))?.split('=')[1]
          : undefined);

      const isStudent = userRole === 'STUDENT';
      const isAdmin = userRole && ['PLATFORM_ADMIN', 'FACULTY_ADMIN', 'FACULTY_MENTOR'].includes(userRole);
      if (returnTo) {
        const isAdminRoute =
          returnTo === '/dashboard' ||
          returnTo.startsWith('/dashboard/') ||
          returnTo === '/admin' ||
          returnTo.startsWith('/admin/') ||
          returnTo === '/events' ||
          returnTo.startsWith('/events/') ||
          returnTo === '/clubs' ||
          returnTo.startsWith('/clubs/');
        if (isStudent && isAdminRoute) {
          if (typeof window !== 'undefined') window.sessionStorage.removeItem('return_to');
          router.push('/student/home');
          return;
        }
        if (typeof window !== 'undefined') window.sessionStorage.removeItem('return_to');
        router.push(returnTo);
      } else {
        router.push(isAdmin ? '/dashboard' : '/student/home');
      }
    }
  }, [store.accessToken, isUserLoading, currentUser, router, searchParams]);

  const handleLogin = () => {
    try {
      setClientError(null);
      lastLoginClickRef.current = Date.now();
      setIsLoading(true);

      const returnTo = getLoginRedirectDestination(searchParams);
      if (returnTo && typeof window !== 'undefined') {
        window.sessionStorage.setItem('return_to', returnTo);
      }
      if (store.accessToken && returnTo) {
        setIsLoading(false);
        router.push(returnTo);
        return;
      }

      const authBase = API_BASE_URL || '';
      window.location.href = `${authBase}/auth/google`;
      setTimeout(() => setIsLoading(false), 8000);
    } catch {
      setIsLoading(false);
      setClientError('Unable to initiate Google sign-in. Please try again.');
    }
  };

  const handleDevBypass = () => {
    const devToken =
      'mock-dev-token.' +
      (typeof btoa === 'function'
        ? btoa(
            JSON.stringify({
              sub: 'dev-student-1',
              email: 'student@adypu.edu.in',
              global_role: 'STUDENT',
            })
          )
        : '') +
      '.sig';
    store.setAccessToken(devToken);
    document.cookie = 'user_role=STUDENT; path=/; max-age=2592000; SameSite=Lax';
    router.push('/student/home');
  };

  const handleDismissError = () => {
    setClientError(null);
    setIsDismissed(true);
    const params = new URLSearchParams(searchParams.toString());
    params.delete('error');
    const targetUrl = params.toString() ? `/login?${params.toString()}` : '/login';
    if (typeof window !== 'undefined') window.history.replaceState(null, '', targetUrl);
    router.replace(targetUrl);
  };

  return (
    <div className="relative z-10 w-full max-w-md">
      {/* Top Back Link */}
      <div className="mb-5 flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-2 font-pixel-hud text-[10px] text-[#f4f0e1]/90 hover:text-[#a8e27c] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Campus Home
        </Link>
        <span className="font-pixel-hud text-[9px] text-[#a8e27c] flex items-center gap-1.5">
          <span className="w-2 h-2 bg-[#a8e27c] animate-nst-pulse" />
          SSO LIVE
        </span>
      </div>

      {/* Main Chamfered Auth Card with unclipped hard gold shadow */}
      <div className="pixel-drop-gold">
        <div className="p-[3px] bg-[#6ad5e7] pixel-cut-diag-lg">
          <div className="bg-[#112a60] p-6 sm:p-8 pixel-cut-diag-lg text-[#f4f0e1]">
          <div className="flex items-center gap-3 mb-5">
            <NstPixelLogo className="w-10 h-10" />
            <div>
              <h1 className="font-pixel-display text-4xl leading-none text-[#f4f0e1]">
                NST EVENTS
              </h1>
              <div className="font-pixel-hud text-[9px] text-[#6ad5e7] mt-0.5">
                Institutional Access Gateway
              </div>
            </div>
          </div>

          <p className="text-sm text-[#a7b6d6] leading-relaxed mb-6">
            Sign in with your verified institutional Google account to discover campus
            events, join clubs, reserve seats, and mark dynamic QR attendance.
          </p>

          {/* Allowed Domains Strip */}
          <div className="grid grid-cols-2 gap-2.5 mb-6">
            <div className="bg-[#061431] border border-[#2b4c8a] p-3">
              <div className="font-pixel-hud text-[8px] text-[#a7b6d6] flex items-center gap-1 mb-1">
                <Lock className="w-3 h-3 text-[#6ad5e7]" /> Students
              </div>
              <div className="font-mono text-[11px] text-[#a8e27c] font-semibold">
                @adypu.edu.in
              </div>
            </div>
            <div className="bg-[#061431] border border-[#2b4c8a] p-3">
              <div className="font-pixel-hud text-[8px] text-[#a7b6d6] flex items-center gap-1 mb-1">
                <ShieldCheck className="w-3 h-3 text-[#d9a520]" /> Faculty
              </div>
              <div className="font-mono text-[11px] text-[#6ad5e7] font-semibold">
                @newtonschool.co
              </div>
            </div>
          </div>

          {/* Auth Error Callout */}
          {(authError || clientError) && (
            <div className="mb-5 bg-[#061431] border-2 border-[#ff7b6b] p-4 pixel-cut-sm">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-pixel-hud text-[9px] text-[#ff7b6b]">
                  {authError?.badge || 'ERROR'}
                </span>
                <button
                  type="button"
                  onClick={handleDismissError}
                  className="font-pixel-hud text-[9px] text-[#a7b6d6] hover:text-[#f4f0e1] cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
              <div className="text-sm font-semibold text-[#f4f0e1]">
                {authError?.title || 'Sign-in Error'}
              </div>
              <p className="text-xs text-[#a7b6d6] mt-1 leading-relaxed">
                {authError?.detail || clientError}
              </p>
              {authError?.canContactCoordinator && (
                <a
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className="inline-block mt-2 font-pixel-hud text-[9px] text-[#6ad5e7] hover:underline"
                >
                  Contact Coordinator →
                </a>
              )}
            </div>
          )}

          {/* Google SSO CTA */}
          <button
            id="btn-google-login"
            suppressHydrationWarning
            type="button"
            onClick={handleLogin}
            disabled={isLoading}
            aria-label="Sign in with Google"
            className="w-full inline-flex items-center justify-center gap-3 px-5 py-3.5 bg-[#f4f0e1] hover:bg-white text-[#0b1f4b] border-2 border-[#061431] font-semibold text-sm pixel-shadow cursor-pointer disabled:opacity-70"
          >
            {isLoading ? (
              <>
                <span className="w-4 h-4 border-2 border-[#0b1f4b]/30 border-t-[#0b1f4b] rounded-full animate-spin" />
                Authenticating...
              </>
            ) : (
              <>
                <GoogleIcon className="w-4 h-4" />
                Continue with Google
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          {/* Local Dev / Preview Bypass */}
          {(process.env.NODE_ENV === 'development' || process.env.NEXT_PUBLIC_DEMO_MODE === 'true') && (
            <button
              id="btn-dev-student-bypass"
              type="button"
              onClick={handleDevBypass}
              className="mt-3 w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#a8e27c] hover:bg-[#bce998] text-[#0b1f4b] border-2 border-[#061431] font-pixel-hud text-[10px] pixel-shadow cursor-pointer"
            >
              Preview Student Home →
            </button>
          )}

          <div className="mt-6 pt-4 border-t border-[#2b4c8a]/70 flex items-center justify-between font-pixel-hud text-[8px] text-[#a7b6d6]">
            <span>2-Tier RBAC + RLS</span>
            <span>ADYPU · PUNE</span>
          </div>
          </div>
        </div>
      </div>

      <div className="mt-5 text-center font-pixel-hud text-[9px] text-[#f4f0e1]/65">
        Newton School of Technology · Student Developer Community
      </div>
    </div>
  );
}

export default function LoginPage() {
  const queryClient = getQueryClient();

  return (
    <QueryClientProvider client={queryClient}>
      <div className="nst-pixel-theme nst-hero-sky relative min-h-screen w-full flex items-center justify-center px-4 py-12 overflow-hidden">
        <div className="nst-dots-dark absolute inset-0 pointer-events-none opacity-60" aria-hidden="true" />

        {/* Glowing Moon */}
        <div
          className="absolute top-[10%] left-[12%] w-28 h-28 sm:w-40 sm:h-40 nst-moon pointer-events-none opacity-90"
          aria-hidden="true"
        />

        {/* Drifting Pixel Clouds */}
        <div
          className="absolute top-[16%] right-[8%] w-32 sm:w-44 opacity-75 animate-nst-drift pointer-events-none"
          aria-hidden="true"
        >
          <PixelCloud className="w-full h-auto" />
        </div>
        <div
          className="absolute top-[46%] left-[5%] w-28 opacity-55 animate-nst-drift pointer-events-none hidden sm:block"
          style={{ '--dur': '26s', '--delay': '-6s' } as React.CSSProperties}
          aria-hidden="true"
        >
          <PixelCloud className="w-full h-auto" fill="#e5eef2" shade="#9ec2d3" />
        </div>

        {/* Campus Skyline Base */}
        <div className="absolute bottom-0 inset-x-0 h-28 sm:h-40 pointer-events-none z-0">
          <CampusSkylineSilhouette />
        </div>

        <Suspense
          fallback={
            <div className="relative z-10 w-full max-w-md bg-[#112a60] border-2 border-[#6ad5e7] p-8 pixel-cut-diag text-center">
              <div className="font-pixel-hud text-xs text-[#a8e27c]">Loading Gateway...</div>
            </div>
          }
        >
          <LoginContent />
        </Suspense>
      </div>
    </QueryClientProvider>
  );
}
