"use client";

import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import { sendEmailVerification } from 'firebase/auth';
import { Button } from '@/components/ui/button';

const RESEND_COOLDOWN_MS = 60_000;

/**
 * Shown to email/password accounts until the address is confirmed.
 * Server features (AI, import, source search, sharing) reject unverified tokens,
 * so this tells the person why and lets them finish without signing out.
 */
export function EmailVerificationBanner({ user }: { user: User }) {
  const [verified, setVerified] = useState(user.emailVerified);
  const [busy, setBusy] = useState<'check' | 'send' | null>(null);
  const [notice, setNotice] = useState('');
  const [lastSentAt, setLastSentAt] = useState(0);

  const usesPassword = user.providerData.some((provider) => provider.providerId === 'password');
  if (verified || !usesPassword) return null;

  const check = async () => {
    setBusy('check');
    setNotice('');
    try {
      await user.reload();
      if (user.emailVerified) {
        // Refresh the ID token so the server sees email_verified: true right away.
        await user.getIdToken(true);
        setVerified(true);
        return;
      }
      setNotice('Not confirmed yet. Open the link in the email, then try again.');
    } catch {
      setNotice('Could not check just now. Check your connection and try again.');
    } finally {
      setBusy(null);
    }
  };

  const resend = async () => {
    if (Date.now() - lastSentAt < RESEND_COOLDOWN_MS) {
      setNotice('A new email was just sent. Give it a minute to arrive.');
      return;
    }
    setBusy('send');
    setNotice('');
    try {
      await sendEmailVerification(user);
      setLastSentAt(Date.now());
      setNotice(`Sent a new link to ${user.email}.`);
    } catch (error: any) {
      setNotice(error?.code === 'auth/too-many-requests'
        ? 'Too many emails sent. Wait a few minutes, then try again.'
        : 'Could not send the email. Try again in a moment.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="border-b border-border bg-muted/60 px-4 py-3 text-sm text-foreground">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-2">
        <p className="min-w-0 flex-1">
          Confirm your email to use AI, imports, source search and sharing. We sent a link to <strong>{user.email}</strong>.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={check} disabled={busy !== null}>
            {busy === 'check' ? 'Checking…' : "I've confirmed it"}
          </Button>
          <Button variant="outline" onClick={resend} disabled={busy !== null}>
            {busy === 'send' ? 'Sending…' : 'Send again'}
          </Button>
        </div>
        <p role="status" aria-live="polite" className="w-full text-sm text-foreground empty:hidden">{notice}</p>
      </div>
    </div>
  );
}
