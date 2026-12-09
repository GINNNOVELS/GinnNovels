do $$
begin
  create type public.app_role as enum ('member', 'admin');
exception
  when duplicate_object then null;
end
$$;

create table if not exists public.user_roles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role public.app_role not null default 'member',
  created_at timestamptz not null default now()
);

alter table public.user_roles enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = (select auth.uid())
      and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

create policy "Users can read their own role"
on public.user_roles for select
to authenticated
using (user_id = (select auth.uid()));

create or replace function public.handle_new_user_role()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.user_roles (user_id, role)
  values (
    new.id,
    case
      when lower(new.email) in (
        'georginany8@gmail.com',
        'isaias.nino.rincon@gmail.com'
      ) then 'admin'::public.app_role
      else 'member'::public.app_role
    end
  )
  on conflict (user_id) do update set role = excluded.role;
  return new;
end;
$$;

drop trigger if exists on_auth_user_role_created on auth.users;

create trigger on_auth_user_role_created
after insert or update of email on auth.users
for each row execute procedure public.handle_new_user_role();

insert into public.user_roles (user_id, role)
select
  id,
  case
    when lower(email) in (
      'georginany8@gmail.com',
      'isaias.nino.rincon@gmail.com'
    ) then 'admin'::public.app_role
    else 'member'::public.app_role
  end
from auth.users
on conflict (user_id) do update set role = excluded.role;
