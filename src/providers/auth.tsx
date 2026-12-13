import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { unregisterPush } from '@/lib/notifications';
import { supabase } from '@/lib/supabase';

type Profile = { id: string; full_name: string | null; phone: string | null; is_admin: boolean };

type AuthState = {
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  /** Emails a one-time code (6 to 8 digits, set by the project's Email OTP Length). */
  sendCode: (email: string) => Promise<void>;
  verifyCode: (email: string, code: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loadedProfile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id;
  useEffect(() => {
    if (!userId) return;
    supabase
      .from('profiles')
      .select('id, full_name, phone, is_admin')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data }) => setProfile(data as Profile | null));
  }, [userId]);

  // Only trust a loaded profile that belongs to the current user.
  const profile = loadedProfile && loadedProfile.id === userId ? loadedProfile : null;

  const value: AuthState = {
    session,
    profile,
    loading,
    async sendCode(email) {
      const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
      if (error) throw error;
    },
    async verifyCode(email, code) {
      const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' });
      if (error) throw error;
    },
    async signOut() {
      await unregisterPush().catch(() => {});
      await supabase.auth.signOut();
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
