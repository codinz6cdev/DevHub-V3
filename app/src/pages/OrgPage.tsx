import { FormEvent, useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, KeyRound, Users } from "lucide-react";
import { must, supabase } from "../lib/supabase";
import { useAuth } from "../lib/auth";

const ROLES = ["MEMBER", "DEVELOPER", "ADMIN", "OWNER"];
type Member = { user_id: string; role: string; profiles: { name: string; email: string } };
type Team = { id: string; name: string; is_private: boolean; team_members: { count: number }[] };
type Invite = { id: string; email: string; role: string; token: string };

export default function OrgPage() {
  const { orgId } = useParams();
  const { user } = useAuth();
  const [orgName, setOrgName] = useState<string | null>(null);
  const [role, setRole] = useState("MEMBER");
  const [members, setMembers] = useState<Member[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [teamName, setTeamName] = useState("");
  const [invite, setInvite] = useState({ email: "", role: "MEMBER" });
  const [code, setCode] = useState(""); const [err, setErr] = useState("");
  const isAdmin = role === "ADMIN" || role === "OWNER";

  const load = useCallback(async () => {
    try {
      const org = must(await supabase.from("organizations").select("name").eq("id", orgId!).single())!;
      const me = must(await supabase.from("org_members").select("role").eq("org_id", orgId!).eq("user_id", user!.id).single())!;
      setOrgName(org.name); setRole(me.role);
      setMembers(must(await supabase.from("org_members").select("user_id, role, profiles(name,email)").eq("org_id", orgId!)) as unknown as Member[]);
      setTeams(must(await supabase.from("teams").select("id,name,is_private,team_members(count)").eq("org_id", orgId!)) as unknown as Team[]);
      if (me.role === "ADMIN" || me.role === "OWNER")
        setInvites(must(await supabase.from("invites").select("id,email,role,token").eq("org_id", orgId!).is("accepted_at", null)) as Invite[]);
    } catch (x: any) { setErr(x.message); }
  }, [orgId, user]);
  useEffect(() => { load(); }, [load]);

  const act = (fn: () => PromiseLike<{ data: any; error: { message: string } | null }>, after?: (d: any) => void) => async (e?: FormEvent) => {
    e?.preventDefault(); setErr("");
    try { const d = must(await fn()); after?.(d); await load(); } catch (x: any) { setErr(x.message); }
  };
  const addTeam = act(() => supabase.rpc("create_team", { p_org: orgId, p_name: teamName, p_description: null, p_private: false }), () => setTeamName(""));
  const sendInvite = act(() => supabase.rpc("create_invite", { p_org: orgId, p_email: invite.email, p_role: invite.role }), (t) => { setCode(t); setInvite({ ...invite, email: "" }); });
  const changeRole = (uid: string, r: string) => act(() => supabase.rpc("set_member_role", { p_org: orgId, p_user: uid, p_role: r }))();
  const remove = (uid: string) => act(() => supabase.rpc("remove_member", { p_org: orgId, p_user: uid }))();

  if (!orgName) return <p className="p-6 text-slate-400">{err || "Loading…"}</p>;
  return (
    <main className="max-w-2xl mx-auto p-5 space-y-8">
      <Link to="/" className="flex items-center gap-1 text-sm text-slate-400"><ArrowLeft size={14} /> All organizations</Link>
      <h1 className="text-2xl font-semibold text-white">{orgName}</h1>
      {err && <p className="text-sm text-red-400">{err}</p>}

      <section className="space-y-3">
        <h2 className="font-medium text-white">Teams</h2>
        {role !== "MEMBER" && (
          <form onSubmit={addTeam} className="flex gap-2">
            <input className="input" placeholder="New team name" value={teamName} onChange={(e) => setTeamName(e.target.value)} required minLength={2} />
            <button className="btn">Create</button>
          </form>
        )}
        {teams.length === 0 ? <p className="text-sm text-slate-400">No teams yet.</p> : teams.map((t) => (
          <div key={t.id} className="flex items-center gap-3 rounded-xl border border-line bg-panel p-3">
            <Users size={18} className="text-cyan" /><span className="flex-1 text-white">{t.name}</span>
            <span className="text-xs text-slate-400">{t.is_private ? "private · " : ""}{t.team_members[0]?.count ?? 0} members</span>
          </div>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="font-medium text-white">Members</h2>
        {members.map((m) => (
          <div key={m.user_id} className="flex items-center gap-2 rounded-xl border border-line bg-panel p-3">
            <div className="flex-1 min-w-0"><p className="text-white truncate">{m.profiles.name}</p><p className="text-xs text-slate-400 truncate">{m.profiles.email}</p></div>
            {isAdmin ? (<>
              <select className="input !w-auto !py-1.5" value={m.role} onChange={(e) => changeRole(m.user_id, e.target.value)}>
                {ROLES.map((r) => <option key={r}>{r}</option>)}
              </select>
              <button className="btn-ghost" onClick={() => remove(m.user_id)}>Remove</button>
            </>) : <span className="text-xs text-slate-400">{m.role.toLowerCase()}</span>}
          </div>
        ))}
      </section>

      {isAdmin && (
        <section className="space-y-3">
          <h2 className="font-medium text-white">Invite someone</h2>
          <form onSubmit={sendInvite} className="space-y-2">
            <input className="input" type="email" placeholder="Their email (they must sign up with it)" value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} required />
            <div className="flex gap-2">
              <select className="input" value={invite.role} onChange={(e) => setInvite({ ...invite, role: e.target.value })}>{ROLES.slice(0, 3).map((r) => <option key={r}>{r}</option>)}</select>
              <button className="btn">Create invite</button>
            </div>
          </form>
          {code && <p className="flex items-start gap-2 break-all rounded-lg border border-line bg-panel p-3 text-xs text-slate-300"><KeyRound size={14} className="mt-0.5 shrink-0 text-cyan" />Send this code: {code}</p>}
          {invites.length > 0 && <p className="text-xs text-slate-400">Pending: {invites.map((i) => i.email).join(", ")}</p>}
        </section>
      )}
    </main>
  );
}
