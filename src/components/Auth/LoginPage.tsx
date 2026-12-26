
"use client";

import React, { useEffect, useRef, useState } from 'react';
import { NoesisStartupMark } from '@/components/shared/NoesisStartupMark';
import Image from 'next/image';
import Link from 'next/link';
import { Capacitor } from '@capacitor/core';
import {
  browserPopupRedirectResolver,
  createUserWithEmailAndPassword,
  getRedirectResult,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  updateProfile,
} from 'firebase/auth';
import { Loader2, Eye, EyeOff, AlertCircle } from 'lucide-react';
import { useAuth } from '@/firebase/provider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { noesisUserError } from '@/lib/user-facing-errors';
import placeholderData from '@/app/lib/placeholder-images.json';

interface LoginPageProps {
  allowDemo: boolean;
  onDemo: () => void;
}

function authMessage(error: unknown) {
  const code = typeof error === 'object' && error && 'code' in error ? String((error as { code?: string }).code) : '';

  if (code.includes('auth/invalid-credential')) return 'Email or password was not recognized.';
  if (code.includes('auth/email-already-in-use')) return 'That email already has a Noesis account.';
  if (code.includes('auth/weak-password')) return 'Use at least 6 characters for your password.';
  if (code.includes('auth/invalid-email')) return 'Enter a valid email address.';
  if (code.includes('auth/missing-password')) return 'Enter your password before continuing.';
  if (code.includes('auth/too-many-requests')) return 'Too many sign-in attempts. Wait a few minutes, then try again.';
  if (code.includes('auth/network-request-failed')) return 'Noesis could not connect. Check your internet connection and try again.';
  if (code.includes('auth/popup-closed-by-user')) return 'Google sign-in was closed before it finished.';
  if (code.includes('auth/account-exists-with-different-credential')) {
    return 'An account already exists for this email with another sign-in method. Sign in that way first, then connect Google from your account.';
  }
  if (code.includes('auth/operation-not-allowed')) return 'This way of signing in is not available. Use another one.';
  if (code.includes('auth/user-not-found')) return 'Email or password was not recognized.';
  if (code.includes('auth/wrong-password')) return 'Email or password was not recognized.';
  if (code.includes('auth/unauthorized-domain')) {
    return 'Google sign-in is not available at this address. Sign in with your email instead.';
  }
  return noesisUserError(error, 'Sign-in did not work. Check your details and try again.');
}

export function LoginPage({ allowDemo, onDemo }: LoginPageProps) {
  const auth = useAuth();
  const { toast } = useToast();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState<'email' | 'google' | 'reset' | null>(null);
  const [errorStatus, setErrorStatus] = useState<string | null>(null);
  const [nativeGoogleUnavailable, setNativeGoogleUnavailable] = useState(false);
  const redirectChecked = useRef(false);

  const logoData = placeholderData?.placeholderImages?.find(img => img.id === 'app-logo');

  useEffect(() => {
    setNativeGoogleUnavailable(Capacitor.isNativePlatform() && !Capacitor.isPluginAvailable('FirebaseAuthentication'));
  }, []);

  useEffect(() => {
    if (redirectChecked.current || Capacitor.isNativePlatform()) return;
    redirectChecked.current = true;

    void getRedirectResult(auth, browserPopupRedirectResolver).catch((error) => {
      setErrorStatus(authMessage(error));
    });
  }, [auth]);

  const submitEmail = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorStatus(null);
    if (!email.trim() || !password.trim()) {
      setErrorStatus('Enter both your email and password.');
      return;
    }
    setBusy('email');
    try {
      if (mode === 'signup') {
        const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (displayName.trim()) await updateProfile(credential.user, { displayName: displayName.trim() });
        // Server features require a verified email, so send the link right away.
        // A failure here must not block the new account; the banner offers "Send again".
        await sendEmailVerification(credential.user).catch((err) => console.warn('Verification email not sent', err));
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
    } catch (error: any) {
      setErrorStatus(authMessage(error));
    } finally {
      setBusy(null);
    }
  };

  const signInGoogle = async () => {
    setErrorStatus(null);
    setBusy('google');
    try {
      if (Capacitor.isNativePlatform()) {
        const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');
        const result = await FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true });
        const idToken = result.credential?.idToken;
        if (!idToken) throw new Error('Google sign-in did not return a credential. Please try again.');
        await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
        return;
      }
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider, browserPopupRedirectResolver);
    } catch (error: any) {
      const code = String(error?.code || '');
      const shouldUseRedirect = [
        'auth/popup-blocked',
        'auth/cancelled-popup-request',
        'auth/operation-not-supported-in-this-environment',
      ].some((fallbackCode) => code.includes(fallbackCode));

      if (shouldUseRedirect && !Capacitor.isNativePlatform()) {
        try {
          const provider = new GoogleAuthProvider();
          provider.setCustomParameters({ prompt: 'select_account' });
          await signInWithRedirect(auth, provider, browserPopupRedirectResolver);
          return;
        } catch (redirectError) {
          error = redirectError;
        }
      }

      setErrorStatus(authMessage(error));
    } finally {
      setBusy(null);
    }
  };

  const resetPassword = async () => {
    setErrorStatus(null);
    if (!email.trim()) {
      setErrorStatus('Enter your email first, then choose Forgot Password.');
      return;
    }
    setBusy('reset');
    try {
      await sendPasswordResetEmail(auth, email.trim());
      toast({ title: 'Reset email sent', description: 'Check your inbox for a password reset link.' });
    } catch (error) {
      setErrorStatus(authMessage(error));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground grid lg:grid-cols-[1.05fr_.95fr] overflow-hidden">
      <section className="relative hidden lg:flex flex-col justify-between border-r border-border bg-sidebar p-12 text-sidebar-foreground">
        <div>
          <div className="flex items-center gap-4">
            <div className="relative size-14 overflow-hidden rounded-2xl bg-brand-paper shadow-[0_0_0_1px_rgba(255,255,255,0.22),0_8px_24px_rgba(0,0,0,0.22)]">
              {logoData && (
                <Image
                  src={logoData.imageUrl}
                  alt={logoData.description}
                  width={56}
                  height={56}
                  className="size-full object-contain"
                  priority
                />
              )}
            </div>
            <div>
              <h1 className="font-headline text-3xl font-bold text-white"><NoesisStartupMark /></h1>
              <p className="noesis-eyebrow text-white/35">Turn thought into understanding.</p>
            </div>
          </div>
        </div>

        <div className="max-w-lg">
          <p className="font-headline text-5xl italic leading-tight text-white/90">
            Build a workspace where study, belief, and growth become a living philosophy.
          </p>
          <p className="mt-6 max-w-md text-sm leading-7 text-white/45">
            Sign in to keep your library, inquiries, writing, and personal atlas connected to your private workspace.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 noesis-eyebrow noesis-eyebrow--sm text-white/35">
          <span>Atlas</span>
          <span>Positions</span>
          <span>Works</span>
        </div>
      </section>

      <section className="flex min-h-screen items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="mb-10 lg:hidden">
            <div className="flex items-center gap-4 mb-6">
              <div className="relative size-12 overflow-hidden rounded-xl bg-brand-paper shadow-sm">
                {logoData && (
                  <Image
                    src={logoData.imageUrl}
                    alt={logoData.description}
                    width={48}
                    height={48}
                    className="size-full object-contain"
                    priority
                  />
                )}
              </div>
              <h1 className="font-headline text-4xl font-bold"><NoesisStartupMark /></h1>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-8 shadow-xl">
            <div className="mb-8">
              <h2 className="font-headline text-3xl font-semibold italic">{mode === 'signup' ? 'Create your account' : 'Welcome back'}</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {mode === 'signup' ? 'Start a private Noesis workspace.' : 'Sign in to continue your research.'}
              </p>
            </div>

            <form onSubmit={submitEmail} className="space-y-5">
              {mode === 'signup' && (
                <div className="space-y-2">
                  <Label htmlFor="login-name">Name</Label>
                  <Input id="login-name" autoComplete="name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="Full Name" className="h-11" />
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="login-email">Email</Label>
                <Input id="login-email" autoComplete="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" className="h-11" />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="login-password">Password</Label>
                  {mode === 'signin' && (
                    <button type="button" onClick={resetPassword} className="text-xs text-muted-foreground hover:text-accent">
                      Forgot Password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Input 
                    id="login-password"
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    type={showPassword ? 'text' : 'password'} 
                    value={password} 
                    onChange={(event) => setPassword(event.target.value)} 
                    placeholder="********" 
                    className="h-11 pr-10" 
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary transition-colors"
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>

              {errorStatus && (
                <p role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-sm leading-6 text-foreground">
                  <AlertCircle className="mt-1 size-4 shrink-0 text-destructive" aria-hidden="true" />{errorStatus}
                </p>
              )}

              <Button type="submit" className="w-full" disabled={busy !== null}>
                {busy === 'email' && <Loader2 className="mr-2 size-4 animate-spin" />}
                {mode === 'signup' ? 'Create Account' : 'Sign In'}
              </Button>
            </form>

            {nativeGoogleUnavailable ? (
              <p className="mt-5 text-center text-xs leading-5 text-muted-foreground">
                Update the Android app to use Google sign-in. You can still sign in with email and password.
              </p>
            ) : (
              <>
                <div className="my-6 flex items-center gap-3">
                  <div className="h-px flex-1 bg-border" />
                  <span className="noesis-eyebrow noesis-eyebrow--sm text-muted-foreground">or</span>
                  <div className="h-px flex-1 bg-border" />
                </div>

                <Button type="button" variant="outline" onClick={signInGoogle} disabled={busy !== null} className="w-full">
                  {busy === 'google' && <Loader2 className="mr-2 size-4 animate-spin" />}
                  Continue with Google
                </Button>
              </>
            )}

            <div className="mt-8 flex flex-col gap-3 text-center text-sm">
              <button
                type="button"
                onClick={() => setMode(mode === 'signup' ? 'signin' : 'signup')}
                className="text-muted-foreground hover:text-foreground font-medium"
              >
                {mode === 'signup' ? 'Already have an account? Sign in.' : 'New to Noesis? Create an account.'}
              </button>
              {allowDemo && (
                <button type="button" onClick={onDemo} className="text-xs text-muted-foreground hover:text-accent font-code tracking-widest uppercase mt-2">
                  Demo Prototype
                </button>
              )}
            </div>
          </div>
          <nav className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-muted-foreground" aria-label="Legal and account links">
            <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
            <Link href="/terms" className="hover:text-foreground">Terms</Link>
            <Link href="/account-deletion" className="hover:text-foreground">Delete account</Link>
          </nav>
        </div>
      </section>
    </div>
  );
}
