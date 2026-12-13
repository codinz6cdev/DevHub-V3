-- DevHub database setup. Paste into Supabase: SQL Editor -> New query -> Run.
create type role_t as enum ('OWNER','ADMIN','DEVELOPER','MEMBER');

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null, email text not null, bio text, created_at timestamptz not null default now()
);
create table organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 60), created_at timestamptz not null default now()
);
create table org_members (
  org_id uuid not null references organizations on delete cascade,
  user_id uuid not null references profiles on delete cascade,
  role role_t not null default 'MEMBER', joined_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create table teams (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations on delete cascade,
  name text not null check (char_length(name) between 2 and 50), description text,
  is_private boolean not null default false, created_at timestamptz not null default now(),
  unique (org_id, name)
);
create table team_members (
  team_id uuid not null references teams on delete cascade,
  user_id uuid not null references profiles on delete cascade,
  role role_t not null default 'MEMBER', primary key (team_id, user_id)
);
create table invites (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations on delete cascade,
  email text not null, role role_t not null default 'MEMBER',
  token text not null unique default replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-',''),
  expires_at timestamptz not null default now() + interval '7 days', accepted_at timestamptz
);

-- Create a profile whenever someone signs up
create function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, name, email)
  values (new.id, coalesce(nullif(new.raw_user_meta_data->>'name',''), split_part(new.email,'@',1)), new.email);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- Helpers (security definer so policies can't recurse)
create function role_rank(r role_t) returns int language sql immutable as
$$ select case r when 'MEMBER' then 1 when 'DEVELOPER' then 2 when 'ADMIN' then 3 else 4 end $$;
create function my_org_role(o uuid) returns role_t language sql stable security definer set search_path = public as
$$ select role from org_members where org_id = o and user_id = auth.uid() $$;
create function is_org_admin(o uuid) returns boolean language sql stable security definer set search_path = public as
$$ select coalesce(role_rank(my_org_role(o)) >= 3, false) $$;
create function team_org(t uuid) returns uuid language sql stable security definer set search_path = public as
$$ select org_id from teams where id = t $$;
create function can_see_team(t uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from teams x where x.id = t and my_org_role(x.org_id) is not null
    and (not x.is_private or is_org_admin(x.org_id)
         or exists (select 1 from team_members m where m.team_id = t and m.user_id = auth.uid()))) $$;

alter table profiles enable row level security;
alter table organizations enable row level security;
alter table org_members enable row level security;
alter table teams enable row level security;
alter table team_members enable row level security;
alter table invites enable row level security;

create policy profiles_read on profiles for select using (
  id = auth.uid() or exists (select 1 from org_members a join org_members b on a.org_id = b.org_id
                             where a.user_id = auth.uid() and b.user_id = profiles.id));
create policy profiles_update on profiles for update using (id = auth.uid()) with check (id = auth.uid());
create policy orgs_read on organizations for select using (my_org_role(id) is not null);
create policy orgs_update on organizations for update using (is_org_admin(id)) with check (is_org_admin(id));
create policy orgs_delete on organizations for delete using (my_org_role(id) = 'OWNER');
create policy members_read on org_members for select using (my_org_role(org_id) is not null);
create policy teams_read on teams for select using (can_see_team(id));
create policy teams_update on teams for update using (is_org_admin(org_id)) with check (is_org_admin(org_id));
create policy teams_delete on teams for delete using (is_org_admin(org_id));
create policy tmembers_read on team_members for select using (can_see_team(team_id));
create policy tmembers_add on team_members for insert with check (
  is_org_admin(team_org(team_id)) and my_org_role(team_org(team_id)) is not null
  and exists (select 1 from org_members o where o.org_id = team_org(team_id) and o.user_id = team_members.user_id));
create policy tmembers_remove on team_members for delete using (user_id = auth.uid() or is_org_admin(team_org(team_id)));
create policy invites_read on invites for select using (is_org_admin(org_id));
create policy invites_delete on invites for delete using (is_org_admin(org_id));
-- Members, invites, orgs and teams are created only through the functions below.

create function create_org(p_name text) returns uuid language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  insert into organizations (name) values (trim(p_name)) returning id into o;
  insert into org_members (org_id, user_id, role) values (o, auth.uid(), 'OWNER');
  return o;
end $$;

create function create_team(p_org uuid, p_name text, p_description text, p_private boolean) returns uuid
language plpgsql security definer set search_path = public as $$
declare t uuid;
begin
  if coalesce(role_rank(my_org_role(p_org)), 0) < 2 then raise exception 'Insufficient permissions'; end if;
  if exists (select 1 from teams where org_id = p_org and name = trim(p_name)) then raise exception 'A team with this name already exists'; end if;
  insert into teams (org_id, name, description, is_private) values (p_org, trim(p_name), p_description, p_private) returning id into t;
  insert into team_members (team_id, user_id, role) values (t, auth.uid(), 'OWNER');
  return t;
end $$;

create function create_invite(p_org uuid, p_email text, p_role role_t) returns text
language plpgsql security definer set search_path = public as $$
declare mine role_t := my_org_role(p_org); tok text;
begin
  if mine is null or role_rank(mine) < 3 then raise exception 'Insufficient permissions'; end if;
  if mine <> 'OWNER' and role_rank(p_role) >= role_rank(mine) then raise exception 'Cannot invite at or above your own role'; end if;
  insert into invites (org_id, email, role) values (p_org, lower(trim(p_email)), p_role) returning token into tok;
  return tok;
end $$;

create function accept_invite(p_token text) returns uuid language plpgsql security definer set search_path = public as $$
declare inv invites;
begin
  select * into inv from invites where token = p_token and accepted_at is null and expires_at > now();
  if not found then raise exception 'Invalid or expired invite'; end if;
  if lower(auth.jwt()->>'email') <> inv.email then raise exception 'This invite was sent to a different email address'; end if;
  insert into org_members (org_id, user_id, role) values (inv.org_id, auth.uid(), inv.role) on conflict do nothing;
  update invites set accepted_at = now() where id = inv.id;
  return inv.org_id;
end $$;

create function set_member_role(p_org uuid, p_user uuid, p_role role_t) returns void
language plpgsql security definer set search_path = public as $$
declare mine role_t := my_org_role(p_org); cur role_t;
begin
  if mine is null or role_rank(mine) < 3 then raise exception 'Insufficient permissions'; end if;
  select role into cur from org_members where org_id = p_org and user_id = p_user;
  if cur is null then raise exception 'Member not found'; end if;
  if mine <> 'OWNER' and (role_rank(cur) >= role_rank(mine) or role_rank(p_role) >= role_rank(mine)) then
    raise exception 'You can only manage roles below your own'; end if;
  if cur = 'OWNER' and p_role <> 'OWNER' and (select count(*) from org_members where org_id = p_org and role = 'OWNER') <= 1 then
    raise exception 'An organization needs at least one owner'; end if;
  update org_members set role = p_role where org_id = p_org and user_id = p_user;
end $$;

create function remove_member(p_org uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare mine role_t := my_org_role(p_org); cur role_t;
begin
  if mine is null then raise exception 'Organization not found'; end if;
  select role into cur from org_members where org_id = p_org and user_id = p_user;
  if cur is null then raise exception 'Member not found'; end if;
  if p_user <> auth.uid() then
    if role_rank(mine) < 3 then raise exception 'Insufficient permissions'; end if;
    if mine <> 'OWNER' and role_rank(cur) >= role_rank(mine) then raise exception 'You can only remove members below your role'; end if;
  end if;
  if cur = 'OWNER' and (select count(*) from org_members where org_id = p_org and role = 'OWNER') <= 1 then
    raise exception 'Transfer ownership before removing the last owner'; end if;
  delete from team_members where user_id = p_user and team_id in (select id from teams where org_id = p_org);
  delete from org_members where org_id = p_org and user_id = p_user;
end $$;

revoke all on function create_org, create_team, create_invite, accept_invite, set_member_role, remove_member from public, anon;
grant execute on function create_org, create_team, create_invite, accept_invite, set_member_role, remove_member to authenticated;
