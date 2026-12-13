import { FormEvent, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Terminal } from "lucide-react";
import { useAuth } from "../lib/auth";

function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const { user, signIn, signUp } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [err, setErr] = useState(""); const [info, setInfo] = useState(""); const [busy, setBusy] = useState(false);
  if (user) return <Navigate to="/" replace />;
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr(""); setInfo(""); setBusy(true);
    try {
      if (mode === "login") { await signIn(f.email, f.password); nav("/"); }
      else {
        const r = await signUp(f.name, f.email, f.password);
        if (r.needsConfirm) setInfo("We sent a verification link to " + f.email + ". Open it to activate your account."); else nav("/");
      }
    } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <main className="min-h-screen flex items-center justify-center p-5">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4">
        <div className="flex items-center gap-2 text-white text-xl font-semibold"><Terminal className="text-cyan" /> DevHub</div>
        <h1 className="text-2xl font-semibold text-white">{mode === "login" ? "Log in to your workspace" : "Create your account"}</h1>
        {mode === "signup" && <input className="input" placeholder="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />}
        <input className="input" type="email" placeholder="Email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
        <input className="input" type="password" placeholder="Password (8+ characters)" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required minLength={8} />
        {err && <p className="text-sm text-red-400">{err}</p>}
        {info && <p className="text-sm text-cyan">{info}</p>}
        <button className="btn w-full" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Log in" : "Create account"}</button>
        <p className="text-sm text-slate-400">
          {mode === "login" ? <>New here? <Link className="text-accent" to="/signup">Create an account</Link></> : <>Have an account? <Link className="text-accent" to="/login">Log in</Link></>}
        </p>
      </form>
    </main>
  );
}
export const Login = () => <AuthForm mode="login" />;
export const Signup = () => <AuthForm mode="signup" />;
