import type { Session } from '@supabase/supabase-js';
import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react';

import { supabase } from './supabase';

type Result = { error: string | null };

type AuthValue = {
  ready: boolean;
  session: Session | null;
  email: string | null;
  /** Creates the account and emails a six-digit code. The account is unusable until the code is confirmed. */
  signUp: (email: string, password: string) => Promise<Result>;
  confirmSignUp: (email: string, code: string) => Promise<Result>;
  signIn: (email: string, password: string) => Promise<Result>;
  /** Emails a six-digit code for choosing a new password. */
  requestReset: (email: string) => Promise<Result>;
  confirmReset: (email: string, code: string, password: string) => Promise<Result>;
  signOut: () => Promise<void>;
  /** Permanently deletes the account and everything stored for it on the server. */
  deleteAccount: () => Promise<Result>;
};

const AuthContext = createContext<AuthValue | null>(null);

const done = (error: { message: string } | null): Result => ({ error: error?.message ?? null });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const value = useMemo<AuthValue>(
    () => ({
      ready,
      session,
      email: session?.user.email ?? null,
      signUp: async (email, password) => done((await supabase.auth.signUp({ email, password })).error),
      confirmSignUp: async (email, code) => {
        const { data, error } = await supabase.auth.verifyOtp({ email, token: code, type: 'signup' });
        if (error || !data.user) return done(error ?? { message: 'Could not confirm the code.' });
        // Sign-up requires ticking the consent box, so confirming the account records when consent was given.
        const saved = await supabase.from('profiles').upsert({ user_id: data.user.id, consent_at: new Date().toISOString() });
        return done(saved.error);
      },
      signIn: async (email, password) => done((await supabase.auth.signInWithPassword({ email, password })).error),
      requestReset: async (email) => done((await supabase.auth.resetPasswordForEmail(email)).error),
      confirmReset: async (email, code, password) => {
        const verified = await supabase.auth.verifyOtp({ email, token: code, type: 'recovery' });
        if (verified.error) return done(verified.error);
        return done((await supabase.auth.updateUser({ password })).error);
      },
      signOut: async () => {
        await supabase.auth.signOut();
      },
      deleteAccount: async () => {
        const { error } = await supabase.rpc('delete_account');
        if (error) return done(error);
        // The server-side user is gone; this only clears the session left on the device.
        await supabase.auth.signOut({ scope: 'local' });
        return { error: null };
      },
    }),
    [ready, session],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): AuthValue {
  const value = use(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
