import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase.js';
import {
  demoLogin,
  demoLogout,
  getDemoSessionUser,
  updateUserProfile,
} from '../services/dataService.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadSupabaseProfile = useCallback(async (authUser) => {
    if (!authUser || !supabase) return null;
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', authUser.id)
      .maybeSingle();

    if (error || !data) {
      return {
        id: authUser.id,
        email: authUser.email,
        full_name: authUser.user_metadata?.full_name || 'Authority User',
        role: 'citizen',
      };
    }
    return data;
  }, []);

  useEffect(() => {
    let mounted = true;

    async function init() {
      if (isSupabaseConfigured && supabase) {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (mounted && session?.user) {
          const profile = await loadSupabaseProfile(session.user);
          if (mounted) setUser(profile);
        }
        if (mounted) setLoading(false);

        const {
          data: { subscription },
        } = supabase.auth.onAuthStateChange(async (_event, sessionData) => {
          if (!mounted) return;
          if (sessionData?.user) {
            const profile = await loadSupabaseProfile(sessionData.user);
            if (mounted) setUser(profile);
          } else {
            setUser(null);
          }
          setLoading(false);
        });

        return () => subscription.unsubscribe();
      } else {
        const demoUser = getDemoSessionUser();
        if (mounted) {
          setUser(demoUser);
          setLoading(false);
        }
      }
    }

    const cleanupPromise = init();
    return () => {
      mounted = false;
      Promise.resolve(cleanupPromise).then((fn) => {
        if (typeof fn === 'function') fn();
      });
    };
  }, [loadSupabaseProfile]);

  const login = async (email, password) => {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) throw error;
      const profile = await loadSupabaseProfile(data.user);
      setUser(profile);
      return profile;
    }
    const profile = demoLogin(email, password);
    setUser(profile);
    return profile;
  };

  const logout = async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    } else {
      demoLogout();
    }
    setUser(null);
  };

  const updateProfile = async (updates) => {
    if (!user) throw new Error('Not authenticated');
    const updated = await updateUserProfile(user.id, updates);
    setUser(updated);
    return updated;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        isAdmin: user?.role === 'admin',
        isDemoMode: !isSupabaseConfigured,
        login,
        logout,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
