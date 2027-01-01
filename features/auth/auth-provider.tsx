"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { CurrentUser, LoginResult } from "@/lib/data/auth";
import { clearStoredDemoUser, getStoredDemoUser, setStoredDemoUser } from "@/lib/data/fallback";
import { isDemoSessionAllowedInEnforcedAccess, isPreviewAuthFallbackEnabled } from "@/lib/auth/runtime";
import type { DemoUser } from "@/types/domain";

type AuthContextValue = {
  user: CurrentUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<LoginResult>;
  useDemoUser: (user: DemoUser) => void;
  logout: () => Promise<void>;
};

const backend = () => import("@/lib/auth/session-backend");

// A sessão fica guardada no navegador com este nome. Sem ela, não há o que consultar.
function hasSavedSession() {
  try {
    return Object.keys(localStorage).some((key) => /^sb-.+-auth-token/.test(key));
  } catch {
    return false;
  }
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const unsubscribe = useRef<(() => void) | undefined>(undefined);

  // Sessão encerrada em outra aba ou vencida: a tela volta a pedir entrada.
  const watchSession = useCallback(async () => {
    const { createSupabaseBrowserClient } = await backend();
    unsubscribe.current?.();
    const subscription = createSupabaseBrowserClient()?.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") setUser((current) => current?.source === "supabase" ? null : current);
    }).data.subscription;
    unsubscribe.current = () => subscription?.unsubscribe();
  }, []);

  useEffect(() => {
    let active = true;

    async function load() {
      let hasRealSession = false;
      try {
        if (!hasSavedSession()) return;
        const { createSupabaseBrowserClient, loadAuthProfile } = await backend();
        await watchSession();
        const supabase = createSupabaseBrowserClient();
        const session = await supabase?.auth.getSession();
        const authUser = session?.data.session?.user;
        if (authUser && supabase) {
          hasRealSession = true;
          const profile = await loadAuthProfile(authUser.id);
          if (active) setUser(profile);
          return;
        }
      } catch (error) {
        if (process.env.NODE_ENV === "development") {
          console.warn("Auth provider Supabase session failed", error);
        }
      } finally {
        if (active) {
          if (!hasRealSession && isPreviewAuthFallbackEnabled()) {
            const demo = getStoredDemoUser();
            setUser((current) => current ?? { ...demo, source: "demo" });
          } else {
            setUser((current) => current ?? null);
          }
          setLoading(false);
        }
      }
    }

    load();
    return () => {
      active = false;
      unsubscribe.current?.();
    };
  }, [watchSession]);

  const login = useCallback(async (email: string, password: string) => {
    const result = await (await backend()).loginWithSupabaseOrDemo(email, password);
    if (result.user) {
      setUser(result.user);
      if (result.user.source === "supabase") await watchSession();
    }
    return result;
  }, [watchSession]);

  const useDemoUser = useCallback((demoUser: DemoUser) => {
    if (!isPreviewAuthFallbackEnabled() && !isDemoSessionAllowedInEnforcedAccess()) return;
    setStoredDemoUser(demoUser);
    setUser({ ...demoUser, source: "demo" });
  }, []);

  const logout = useCallback(async () => {
    await (await backend()).logoutEverywhere();
    clearStoredDemoUser();
    if (isPreviewAuthFallbackEnabled()) {
      const demo = getStoredDemoUser();
      setUser({ ...demo, source: "demo" });
    } else {
      setUser(null);
    }
    router.push("/entrar");
  }, [router]);

  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      useDemoUser,
      logout
    }),
    [loading, login, logout, useDemoUser, user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
