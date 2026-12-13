import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "../lib/supabase";

// Reached via devhub://auth?access_token=...&refresh_token=... after the user verifies their email.
export default function AuthCallback() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [err, setErr] = useState("");
  useEffect(() => {
    const access_token = params.get("access_token"), refresh_token = params.get("refresh_token");
    if (!access_token || !refresh_token) { setErr("This sign-in link is incomplete."); return; }
    supabase.auth.setSession({ access_token, refresh_token }).then(({ error }) => {
      if (error) setErr(error.message); else nav("/", { replace: true });
    });
  }, []);
  return (
    <main className="min-h-screen flex items-center justify-center p-6 text-center">
      {err ? <div className="space-y-3"><p className="text-red-400">{err}</p><a className="text-accent" href="#/login">Go to log in</a></div>
           : <p className="text-slate-400">Signing you in…</p>}
    </main>
  );
}
