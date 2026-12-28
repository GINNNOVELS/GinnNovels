-- Permite reservar acceso a un curso antes de que la persona cree su cuenta.
-- La invitación se reclama automáticamente al registrarse con el mismo correo.

create table if not exists public.course_access_invites (
  email text not null,
  course_id text not null references public.courses (id) on delete cascade,
  granted_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (email, course_id),
  constraint normalized_invite_email check (email = lower(trim(email)))
);

alter table public.course_access_invites enable row level security;

drop policy if exists "Admins manage course invitations" on public.course_access_invites;
create policy "Admins manage course invitations"
on public.course_access_invites for all to authenticated
using (public.is_admin())
with check (public.is_admin());

create or replace function public.claim_course_access_invites()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is null then return new; end if;

  insert into public.course_enrollments (user_id, course_id, source, granted_by)
  select new.id, invites.course_id, 'admin', invites.granted_by
  from public.course_access_invites as invites
  where invites.email = lower(trim(new.email))
  on conflict (user_id, course_id) do nothing;

  delete from public.course_access_invites
  where email = lower(trim(new.email));

  return new;
end;
$$;

drop trigger if exists on_auth_user_claim_course_access on auth.users;
create trigger on_auth_user_claim_course_access
after insert or update of email on auth.users
for each row execute procedure public.claim_course_access_invites();

-- Reclama también invitaciones que pudieran coincidir con cuentas ya existentes.
insert into public.course_enrollments (user_id, course_id, source, granted_by)
select users.id, invites.course_id, 'admin', invites.granted_by
from public.course_access_invites as invites
join auth.users as users on lower(users.email) = invites.email
on conflict (user_id, course_id) do nothing;

delete from public.course_access_invites as invites
using auth.users as users
where lower(users.email) = invites.email;

drop function if exists public.admin_set_course_access(text, text, boolean);

create function public.admin_set_course_access(target_email text, target_course_id text, grant_access boolean default true)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalized_email text := lower(trim(target_email));
  target_user_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Se requiere acceso de administrador';
  end if;
  if normalized_email = '' then raise exception 'Ingresa un correo válido'; end if;
  if not exists (select 1 from public.courses where id = target_course_id) then
    raise exception 'El curso no existe';
  end if;

  select id into target_user_id
  from auth.users
  where lower(email) = normalized_email
  limit 1;

  if grant_access and target_user_id is not null then
    insert into public.course_enrollments (user_id, course_id, source, granted_by)
    values (target_user_id, target_course_id, 'admin', auth.uid())
    on conflict (user_id, course_id) do nothing;
    delete from public.course_access_invites where email = normalized_email and course_id = target_course_id;
    return 'granted';
  elsif grant_access then
    insert into public.course_access_invites (email, course_id, granted_by)
    values (normalized_email, target_course_id, auth.uid())
    on conflict (email, course_id) do update set granted_by = excluded.granted_by;
    return 'invited';
  end if;

  if target_user_id is not null then
    delete from public.course_enrollments where user_id = target_user_id and course_id = target_course_id;
  end if;
  delete from public.course_access_invites where email = normalized_email and course_id = target_course_id;
  return 'revoked';
end;
$$;

create or replace function public.admin_list_access_accounts()
returns table (user_id uuid, email text, full_name text, created_at timestamptz, course_ids text[], is_registered boolean)
language sql
security definer
set search_path = ''
as $$
  with registered as (
    select
      users.id as user_id,
      users.email::text as email,
      profiles.full_name,
      users.created_at,
      coalesce(array_agg(enrollments.course_id order by enrollments.course_id) filter (where enrollments.course_id is not null), '{}'::text[]) as course_ids,
      true as is_registered
    from auth.users as users
    left join public.profiles as profiles on profiles.id = users.id
    left join public.course_enrollments as enrollments on enrollments.user_id = users.id
    where public.is_admin()
    group by users.id, users.email, profiles.full_name, users.created_at
  ), pending as (
    select
      null::uuid as user_id,
      invites.email,
      null::text as full_name,
      min(invites.created_at) as created_at,
      array_agg(invites.course_id order by invites.course_id) as course_ids,
      false as is_registered
    from public.course_access_invites as invites
    where public.is_admin()
      and not exists (select 1 from auth.users as existing_users where lower(existing_users.email) = invites.email)
    group by invites.email
  )
  select * from registered
  union all
  select * from pending
  order by created_at desc;
$$;

revoke all on function public.admin_set_course_access(text, text, boolean) from public;
revoke all on function public.admin_list_access_accounts() from public;
grant execute on function public.admin_set_course_access(text, text, boolean) to authenticated;
grant execute on function public.admin_list_access_accounts() to authenticated;
