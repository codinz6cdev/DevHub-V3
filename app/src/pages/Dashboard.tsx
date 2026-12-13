import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Building2, KeyRound, LogOut, Plus } from "lucide-react";
import { must, supabase } from "../lib/supabase";
import { useAuth } from "../lib/auth";

type Row = { role: string; organizations: { id: string; name: string } };

export default function Dashboard() {
  const { user, signOut } = useAuth();
  const [orgs, setOrgs] = useState<Row[] | null>(null);
  const [name, setName] = useState(""); const [code, setCode] = useState(""); const [err, setErr] = useState("");
  const load = async () => {
    try {
      const rows = must(await supabase.from("org_members").select("role, organizations(id,name)").eq("user_id", user!.id));
      setOrgs(rows as unknown as Row[]);
    } catch (x: any) { setErr(x.message); }
  };
  useEffect(() => { load(); }, []);
  const run = (fn: () => PromiseLike<any>, after: () => void) => async (e: FormEvent) => {
    e.preventDefault(); setErr("");
    try { must(await fn()); after(); load(); } catch (x: any) { setErr(x.message); }
  };
  return (
    <main className="max-w-2xl mx-auto p-5 space-y-6">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-white">Hi, {user?.name}</h1>
        <button className="btn-ghost flex items-center gap-1" onClick={signOut}><LogOut size={14} /> Log out</button>
      </header>
      <form onSubmit={run(() => supabase.rpc("create_org", { p_name: name }), () => setName(""))} className="flex gap-2">
        <input className="input" placeholder="New organization name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
        <button className="btn flex items-center gap-1"><Plus size={16} /> Create</button>
      </form>
      <form onSubmit={run(() => supabase.rpc("accept_invite", { p_token: code.trim() }), () => setCode(""))} className="flex gap-2">
        <input className="input" placeholder="Invite code" value={code} onChange={(e) => setCode(e.target.value)} required />
        <button className="btn-ghost flex items-center gap-1"><KeyRound size={16} /> Join</button>
      </form>
      {err && <p className="text-sm text-red-400">{err}</p>}
      {orgs === null ? <p className="text-slate-400">Loading…</p> : orgs.length === 0 ? (
        <p className="text-slate-400">You're not in any organization yet. Create one above, or paste an invite code from your admin.</p>
      ) : (
        <ul className="space-y-2">
          {orgs.map((o) => (
            <li key={o.organizations.id}>
              <Link to={`/org/${o.organizations.id}`} className="flex items-center gap-3 rounded-xl border border-line bg-panel p-4">
                <Building2 className="text-violet" size={20} /><span className="flex-1 text-white">{o.organizations.name}</span>
                <span className="text-xs text-slate-400">{o.role.toLowerCase()}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
