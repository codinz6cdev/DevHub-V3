import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase, VERIFY_URL } from "./supabase";

export type User = { id: string; email: string; name: string };
type Ctx = {
  user: User | null; loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<{ needsConfirm: boolean }>;
  signOut: () => Promise<void>;
};
const AuthCtx = createContext<Ctx>(null!);
export const useAuth = () => useContext(AuthCtx);

const toUser = (s: Session | null): User | null =>
  s ? { id: s.user.id, email: s.user.email ?? "", name: (s.user.user_metadata?.name as string) || (s.user.email ?? "").split("@")[0] } : null;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setUser(toUser(data.session)); setLoading(false); });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setUser(toUser(s)));
    return () => data.subscription.unsubscribe();
  }, []);
  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);
  };
  const signUp = async (name: string, email: string, password: string) => {
    const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { name }, emailRedirectTo: VERIFY_URL } });
    if (error) throw new Error(error.message);
    return { needsConfirm: !data.session };
  };
  const signOut = async () => { await supabase.auth.signOut(); };
  return <AuthCtx.Provider value={{ user, loading, signIn, signUp, signOut }}>{children}</AuthCtx.Provider>;
}
