-- Chạy toàn bộ file này trong Supabase: SQL Editor > New query > Run.
create table public.teams (
  id uuid primary key default gen_random_uuid(), name text not null, owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table public.team_members (
  team_id uuid references public.teams(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','member')),
  primary key (team_id,user_id)
);
create table public.projects (
  id uuid primary key default gen_random_uuid(), team_id uuid not null references public.teams(id) on delete cascade,
  name text not null, created_at timestamptz not null default now()
);
create table public.tasks (
  id uuid primary key default gen_random_uuid(), project_id uuid not null references public.projects(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200), status text not null default 'todo' check (status in ('todo','doing','done')),
  due_date date, created_at timestamptz not null default now()
);

-- Mỗi tài khoản mới tự có một team và một dự án khởi đầu.
-- Vì trigger chạy trong database, nó không phụ thuộc vào trình duyệt của người dùng.
create or replace function public.create_personal_workspace()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare new_team_id uuid;
begin
  insert into public.teams (name, owner_id)
  values ('Nhóm của tôi', new.id)
  returning id into new_team_id;
  insert into public.team_members (team_id, user_id, role)
  values (new_team_id, new.id, 'owner');
  insert into public.projects (team_id, name)
  values (new_team_id, 'Dự án đầu tiên');
  return new;
end;
$$;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.create_personal_workspace();
alter table public.teams enable row level security; alter table public.team_members enable row level security; alter table public.projects enable row level security; alter table public.tasks enable row level security;
create policy "team members read teams" on public.teams for select using (owner_id = auth.uid() or exists (select 1 from public.team_members m where m.team_id=id and m.user_id=auth.uid()));
create policy "users create teams" on public.teams for insert with check (owner_id = auth.uid());
create policy "members read membership" on public.team_members for select using (user_id=auth.uid() or exists (select 1 from public.teams t where t.id=team_id and t.owner_id=auth.uid()));
create policy "owners manage membership" on public.team_members for all using (exists (select 1 from public.teams t where t.id=team_id and t.owner_id=auth.uid())) with check (exists (select 1 from public.teams t where t.id=team_id and t.owner_id=auth.uid()));
create policy "team members read projects" on public.projects for select using (exists (select 1 from public.teams t where t.id=team_id and (t.owner_id=auth.uid() or exists (select 1 from public.team_members m where m.team_id=t.id and m.user_id=auth.uid()))));
create policy "team members create projects" on public.projects for insert with check (exists (select 1 from public.teams t where t.id=team_id and (t.owner_id=auth.uid() or exists (select 1 from public.team_members m where m.team_id=t.id and m.user_id=auth.uid()))));
create policy "team members read tasks" on public.tasks for select using (exists (select 1 from public.projects p join public.teams t on t.id=p.team_id where p.id=project_id and (t.owner_id=auth.uid() or exists (select 1 from public.team_members m where m.team_id=t.id and m.user_id=auth.uid()))));
create policy "team members create tasks" on public.tasks for insert with check (exists (select 1 from public.projects p join public.teams t on t.id=p.team_id where p.id=project_id and (t.owner_id=auth.uid() or exists (select 1 from public.team_members m where m.team_id=t.id and m.user_id=auth.uid()))));
