-- Uniquest: production readiness (Phase 9)
--
--   * Error monitoring without a third party: the site reports unexpected errors here,
--     grouped so the same fault is one row, and administrators read and close them.
--   * Hardening found in the security review: a read-only view no longer carries write
--     privileges for the API roles.
--
-- Reports hold no account, no email and no address details: only the message, the
-- stack, the page path without its query, and the release that was running.

-- 1. Error reports ---------------------------------------------------------------------------

create table public.client_errors (
  id bigint generated always as identity primary key,
  fingerprint text not null unique,
  message text not null check (char_length(message) between 1 and 500),
  stack text check (char_length(stack) <= 4000),
  path text not null check (char_length(path) between 1 and 200),
  release text check (char_length(release) <= 64),
  occurrences integer not null default 1 check (occurrences > 0),
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references auth.users (id) on delete set null
);

create index client_errors_open_idx on public.client_errors (last_seen desc)
  where resolved_at is null;
create index client_errors_first_seen_idx on public.client_errors (first_seen);

alter table public.client_errors enable row level security;
revoke all on public.client_errors from public, anon, authenticated;
grant select, delete on public.client_errors to authenticated;

create policy "Admins read" on public.client_errors
  for select to authenticated using (public.is_admin());
create policy "Admins delete" on public.client_errors
  for delete to authenticated using (public.is_admin());

-- Removes what could identify a person before anything is stored.
create or replace function public.scrub_report_text(p_text text, p_max integer)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(left(trim(
    regexp_replace(
      regexp_replace(
        regexp_replace(coalesce(p_text, ''), '[^\s@<>"'']+@[^\s@<>"'']+\.[a-zA-Z]{2,}', '[email]', 'g'),
        '(access_token|refresh_token|token|code|apikey|key)=[^&\s"'']+', '\1=[hidden]', 'gi'),
      'eyJ[A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+', '[token]', 'g')
  ), p_max), '');
$$;

-- Anyone may report, guests included, because errors happen before people log in.
-- New kinds of error are capped per hour and in total, so a flood can't fill the table.
create or replace function public.report_client_error(
  p_message text,
  p_stack text default null,
  p_path text default '/',
  p_release text default null
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_message text := public.scrub_report_text(regexp_replace(p_message, '\s+', ' ', 'g'), 500);
  v_stack text := public.scrub_report_text(p_stack, 4000);
  v_path text := left(split_part(split_part(coalesce(trim(p_path), ''), '?', 1), '#', 1), 200);
  v_release text := left(nullif(trim(p_release), ''), 64);
  v_frame text;
  v_fingerprint text;
begin
  if v_message is null then
    return;
  end if;
  if v_path !~ '^/' then
    v_path := '/';
  end if;
  v_path := public.scrub_report_text(v_path, 200);

  -- The first frame of the stack, without line and column, so a new build of the
  -- same code still groups with the old reports.
  v_frame := (
    select regexp_replace(line, ':\d+(:\d+)?\)?$', '')
    from unnest(string_to_array(coalesce(v_stack, ''), E'\n')) with ordinality as s (line, n)
    where line ~ '(\sat\s|@)'
    order by n
    limit 1
  );
  v_fingerprint := md5(lower(v_message) || '|' || coalesce(regexp_replace(v_frame, '-[A-Za-z0-9_-]{8}\.js', '.js', 'g'), ''));

  update public.client_errors
     set occurrences = least(occurrences, 2000000000) + 1,
         last_seen = now(),
         path = v_path,
         stack = coalesce(v_stack, stack),
         release = coalesce(v_release, release),
         -- It came back, so it isn't fixed.
         resolved_at = null,
         resolved_by = null
   where fingerprint = v_fingerprint;
  if found then
    return;
  end if;

  if (select count(*) from public.client_errors where first_seen > now() - interval '1 hour') >= 100
     or (select count(*) from public.client_errors) >= 2000 then
    return;
  end if;

  -- Closed reports nobody has seen for 90 days are no longer useful.
  delete from public.client_errors
   where resolved_at is not null and last_seen < now() - interval '90 days';

  insert into public.client_errors (fingerprint, message, stack, path, release)
  values (v_fingerprint, v_message, v_stack, v_path, v_release)
  on conflict (fingerprint) do update
    set occurrences = public.client_errors.occurrences + 1, last_seen = now();
end;
$$;

-- Close or reopen a report. Administrators only.
create or replace function public.set_client_error_resolved(p_id bigint, p_resolved boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only administrators can close error reports.' using errcode = '42501';
  end if;
  update public.client_errors
     set resolved_at = case when p_resolved then now() end,
         resolved_by = case when p_resolved then auth.uid() end
   where id = p_id;
  if not found then
    raise exception 'That report no longer exists.' using errcode = '22023';
  end if;
end;
$$;

-- 2. Hardening -------------------------------------------------------------------------------

-- A read-only view: nobody writes through it.
revoke insert, update, delete, truncate on public.programme_annual_tuition
  from public, anon, authenticated;

-- Grants ------------------------------------------------------------------------------------------

revoke execute on function public.scrub_report_text(text, integer) from public, anon, authenticated;
grant execute on function public.report_client_error(text, text, text, text) to anon, authenticated;
revoke execute on function public.report_client_error(text, text, text, text) from public;
grant execute on function public.set_client_error_resolved(bigint, boolean) to authenticated;
revoke execute on function public.set_client_error_resolved(bigint, boolean) from public, anon;
