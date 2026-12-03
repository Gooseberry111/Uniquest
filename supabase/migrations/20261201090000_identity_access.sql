-- Uniquest: identity and access (Phase 3)
--
-- Profiles, roles and permissions. Every authorisation decision is made in
-- the database (Row Level Security and SECURITY DEFINER functions), never
-- only in the browser.
--
-- Roles (cumulative): student < editor < reviewer < admin
--   student   default for every new account
--   editor    creates and edits catalogue records, submits them for review
--   reviewer  verifies or rejects submissions (never their own)
--   admin     everything, including archiving and role management

create type public.app_role as enum ('student', 'editor', 'reviewer', 'admin');

-- Profiles -------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text check (char_length(full_name) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Roles ----------------------------------------------------------------------

create table public.user_roles (
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.app_role not null,
  granted_by uuid references auth.users (id) on delete set null,
  granted_at timestamptz not null default now(),
  primary key (user_id, role)
);

create table public.role_permissions (
  role public.app_role not null,
  permission text not null check (permission ~ '^[a-z_]+\.[a-z_]+$'),
  primary key (role, permission)
);

insert into public.role_permissions (role, permission) values
  ('student', 'profile.manage_own'),
  ('editor', 'catalogue.read_all'),
  ('editor', 'catalogue.create'),
  ('editor', 'catalogue.edit_draft'),
  ('editor', 'catalogue.submit'),
  ('editor', 'sources.create'),
  ('reviewer', 'catalogue.read_all'),
  ('reviewer', 'catalogue.create'),
  ('reviewer', 'catalogue.edit_draft'),
  ('reviewer', 'catalogue.submit'),
  ('reviewer', 'catalogue.review'),
  ('reviewer', 'sources.create'),
  ('admin', 'catalogue.read_all'),
  ('admin', 'catalogue.create'),
  ('admin', 'catalogue.edit_draft'),
  ('admin', 'catalogue.edit_any'),
  ('admin', 'catalogue.submit'),
  ('admin', 'catalogue.review'),
  ('admin', 'catalogue.archive'),
  ('admin', 'sources.create'),
  ('admin', 'sources.manage'),
  ('admin', 'reference.manage'),
  ('admin', 'users.manage_roles'),
  ('admin', 'settings.manage');

-- Role helpers ---------------------------------------------------------------
-- SECURITY DEFINER so they can read user_roles regardless of the caller's
-- RLS, but they only ever answer questions about the caller (auth.uid()).

create or replace function public.has_role(required public.app_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles ur
    where ur.user_id = auth.uid()
      and ur.role >= required   -- enum order makes roles cumulative
  );
$$;

create or replace function public.is_editor() returns boolean
language sql stable security definer set search_path = ''
as $$ select public.has_role('editor'); $$;

create or replace function public.is_reviewer() returns boolean
language sql stable security definer set search_path = ''
as $$ select public.has_role('reviewer'); $$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select public.has_role('admin'); $$;

create or replace function public.has_permission(p text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.role_permissions rp on rp.role = ur.role
    where ur.user_id = auth.uid() and rp.permission = p
  );
$$;

-- Staff see unpublished records only inside the admin area. The admin client
-- sends the header "x-uniquest-context: admin"; without it, staff browsing the
-- public site see exactly what every visitor sees. The header alone grants
-- nothing: the caller must also hold a staff role.
create or replace function public.in_staff_context()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
           nullif(current_setting('request.headers', true), '')::json ->> 'x-uniquest-context', ''
         ) = 'admin'
         and public.has_role('editor');
$$;

-- The caller's roles, for the frontend to decide what to show (never to authorise).
create or replace function public.my_roles()
returns public.app_role[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(role order by role), '{}')
  from public.user_roles where user_id = auth.uid();
$$;

-- New accounts get a profile and the student role -----------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, nullif(left(trim(new.raw_user_meta_data ->> 'full_name'), 120), ''))
  on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'student')
  on conflict do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Accounts that already existed before this migration.
insert into public.profiles (id, full_name)
select id, nullif(left(trim(raw_user_meta_data ->> 'full_name'), 120), '') from auth.users
on conflict (id) do nothing;
insert into public.user_roles (user_id, role)
select id, 'student' from auth.users
on conflict do nothing;

-- Role management (admins only, audited, never leaves the platform without an admin)

create or replace function public.set_user_role(p_user uuid, p_role public.app_role, p_grant boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only administrators can change roles' using errcode = '42501';
  end if;
  if p_role = 'student' and not p_grant then
    raise exception 'The student role cannot be removed' using errcode = '22023';
  end if;
  if p_grant then
    insert into public.user_roles (user_id, role, granted_by)
    values (p_user, p_role, auth.uid())
    on conflict do nothing;
  else
    if p_role = 'admin'
       and (select count(*) from public.user_roles where role = 'admin') <= 1
       and exists (select 1 from public.user_roles where user_id = p_user and role = 'admin') then
      raise exception 'Uniquest must always have at least one administrator' using errcode = '22023';
    end if;
    delete from public.user_roles where user_id = p_user and role = p_role;
  end if;
end;
$$;

-- Row Level Security ---------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.role_permissions enable row level security;

create policy "Read own profile" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());
create policy "Update own profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "Read own roles" on public.user_roles
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
-- No insert/update/delete policies: roles change only through set_user_role().

create policy "Read permissions" on public.role_permissions
  for select to authenticated using (true);

-- Start from nothing (Supabase grants new tables broad defaults), then allow
-- exactly what is needed.
revoke all on public.profiles, public.user_roles, public.role_permissions from anon, authenticated;
grant select, update (full_name) on public.profiles to authenticated;
grant select on public.user_roles, public.role_permissions to authenticated;
grant execute on function
  public.has_role(public.app_role),
  public.is_editor(),
  public.is_reviewer(),
  public.is_admin(),
  public.in_staff_context(),
  public.has_permission(text),
  public.my_roles(),
  public.set_user_role(uuid, public.app_role, boolean)
to authenticated;
-- Functions are executable by PUBLIC by default; revoking from anon alone is not enough.
revoke execute on function public.set_user_role(uuid, public.app_role, boolean) from public, anon;
