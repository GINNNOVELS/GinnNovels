-- El rol se asigna al registrarse. Cambiar de correo ya no reemplaza un rol existente.
drop trigger if exists on_auth_user_role_created on auth.users;
create trigger on_auth_user_role_created
after insert on auth.users
for each row execute procedure public.handle_new_user_role();

create table public.teacher_courses (
  teacher_id uuid not null references auth.users (id) on delete cascade,
  course_id text not null references public.courses (id) on delete cascade,
  primary key (teacher_id, course_id)
);

alter table public.teacher_courses enable row level security;
revoke all on public.teacher_courses from anon, authenticated;
grant select on public.teacher_courses to authenticated;

create policy "Admins and assigned teachers read teacher courses"
on public.teacher_courses for select to authenticated
using (
  public.is_admin()
  or (
    teacher_id = (select auth.uid())
    and exists (
      select 1 from public.user_roles
      where user_id = (select auth.uid()) and role = 'teacher'
    )
  )
);

create function public.admin_set_teacher(target_user_id uuid, assigned_course_ids text[])
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  target_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Se requieren permisos de administración.';
  end if;

  select id into target_id from auth.users
  where id = target_user_id
  for update;

  if target_id is null then
    raise exception 'La cuenta debe registrarse antes de recibir el rol de profesor.';
  end if;
  if exists (select 1 from public.user_roles where user_id = target_id and role = 'admin') then
    raise exception 'La cuenta ya tiene permisos de administración.';
  end if;
  if assigned_course_ids is null or exists (
    select 1 from unnest(assigned_course_ids) as assigned(course_id)
    where not exists (select 1 from public.courses where id = assigned.course_id)
  ) then
    raise exception 'Selecciona cursos válidos.';
  end if;

  insert into public.user_roles (user_id, role)
  values (
    target_id,
    case when cardinality(assigned_course_ids) > 0 then 'teacher'::public.app_role else 'member'::public.app_role end
  )
  on conflict (user_id) do update set role = excluded.role;

  delete from public.teacher_courses where teacher_id = target_id;
  insert into public.teacher_courses (teacher_id, course_id)
  select distinct target_id, assigned.course_id from unnest(assigned_course_ids) as assigned(course_id);
end;
$$;

create function public.teacher_list_courses()
returns table (course_id text, title text, student_count bigint)
language sql
stable
security definer set search_path = ''
as $$
  select courses.id, courses.title, count(enrollments.user_id)
  from public.teacher_courses as assignments
  join public.user_roles as roles on roles.user_id = assignments.teacher_id and roles.role = 'teacher'
  join public.courses as courses on courses.id = assignments.course_id
  left join public.course_enrollments as enrollments on enrollments.course_id = courses.id
  where assignments.teacher_id = (select auth.uid())
  group by courses.id, courses.title, courses.sort_order
  order by courses.sort_order, courses.id;
$$;

create function public.teacher_list_students(target_course_id text)
returns table (student_id uuid, full_name text, enrolled_at timestamptz)
language sql
stable
security definer set search_path = ''
as $$
  select enrollments.user_id, profiles.full_name, enrollments.created_at
  from public.teacher_courses as assignments
  join public.user_roles as roles on roles.user_id = assignments.teacher_id and roles.role = 'teacher'
  join public.course_enrollments as enrollments on enrollments.course_id = assignments.course_id
  left join public.profiles as profiles on profiles.id = enrollments.user_id
  where assignments.teacher_id = (select auth.uid())
    and assignments.course_id = target_course_id
  order by enrollments.created_at desc, enrollments.user_id;
$$;

revoke all on function public.admin_set_teacher(uuid, text[]) from public;
revoke all on function public.teacher_list_courses() from public;
revoke all on function public.teacher_list_students(text) from public;
grant execute on function public.admin_set_teacher(uuid, text[]) to authenticated;
grant execute on function public.teacher_list_courses() to authenticated;
grant execute on function public.teacher_list_students(text) to authenticated;
