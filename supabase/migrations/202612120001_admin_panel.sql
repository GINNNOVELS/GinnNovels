-- Panel administrativo de Gin & Novels.
-- Mantiene la autorización en la base de datos; ocultar botones en React no es seguridad suficiente.

insert into public.user_roles (user_id, role)
select id, 'admin'::public.app_role
from auth.users
where lower(email) in ('georginany8@gmail.com', 'isaias.nino.rincon@gmail.com')
on conflict (user_id) do update set role = 'admin'::public.app_role;

create table if not exists public.courses (
  id text primary key,
  title text not null,
  subtitle text not null default '',
  description text not null default '',
  price numeric(10, 2) not null check (price >= 0),
  sale_price numeric(10, 2) check (sale_price is null or sale_price >= 0),
  sale_starts_at timestamptz,
  sale_ends_at timestamptz,
  status text not null default 'draft' check (status in ('draft', 'published', 'hidden', 'coming_soon')),
  level text not null default 'Nivel inicial',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint valid_sale_dates check (sale_ends_at is null or sale_starts_at is null or sale_ends_at > sale_starts_at)
);

create table if not exists public.course_lessons (
  course_id text not null references public.courses (id) on delete cascade,
  position integer not null check (position > 0),
  title text not null,
  duration text not null default '',
  description text not null default '',
  video_id text,
  headline_primary text not null default '',
  headline_secondary text not null default '',
  intro text not null default '',
  reflection_primary text not null default '',
  reflection_secondary text not null default '',
  point_one text not null default '',
  point_two text not null default '',
  point_three text not null default '',
  status text not null default 'draft' check (status in ('draft', 'published', 'hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (course_id, position)
);

create table if not exists public.course_enrollments (
  user_id uuid not null references auth.users (id) on delete cascade,
  course_id text not null references public.courses (id) on delete cascade,
  source text not null default 'admin' check (source in ('admin', 'purchase', 'gift', 'migration')),
  granted_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (user_id, course_id)
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists courses_set_updated_at on public.courses;
create trigger courses_set_updated_at before update on public.courses
for each row execute procedure public.set_updated_at();

drop trigger if exists course_lessons_set_updated_at on public.course_lessons;
create trigger course_lessons_set_updated_at before update on public.course_lessons
for each row execute procedure public.set_updated_at();

insert into public.courses (id, title, subtitle, description, price, status, level, sort_order)
values
  ('watercolor', 'Acuarela botánica', 'Pinta tu propio jardín', 'De las primeras mezclas a tu propio jardín pintado.', 799, 'published', 'Nivel inicial', 1),
  ('ink', 'Tinta y observación', 'Cuaderno de artista', 'Una práctica cotidiana para mirar con más atención.', 649, 'published', 'Nivel inicial', 2),
  ('color', 'Color sin miedo', 'Teoría del color sensible', 'Paletas expresivas para contar lo que todavía no tiene palabras.', 599, 'published', 'Nivel inicial', 3)
on conflict (id) do nothing;

insert into public.course_lessons
  (course_id, position, title, duration, description, video_id, headline_primary, headline_secondary, intro, reflection_primary, reflection_secondary, point_one, point_two, point_three, status)
values
  ('watercolor', 1, 'Bienvenid@ al ritual de pintar', '08 min', 'Prepara tu espacio y conoce la ruta creativa que seguiremos junt@s.', 'eheu9JLALw0', 'Bienvenid@ al ritual', 'de pintar', 'Prepara una mesa amable, conoce tus materiales y descubre cómo recorrer el curso sin prisa ni exigencias.', 'Prepara tu mesa.', 'Abre la curiosidad.', 'Reconocer los materiales esenciales para comenzar.', 'Organizar un espacio cómodo y luminoso.', 'Definir una intención sencilla para tu práctica.', 'published'),
  ('watercolor', 2, 'Tu primera paleta de color', '14 min', 'Aprende a elegir pigmentos versátiles y a construir una paleta armónica.', null, 'Tu primera paleta', 'de color', 'Elige pocos pigmentos y aprende a relacionarlos para construir una paleta versátil, armónica y profundamente tuya.', 'Menos colores.', 'Más posibilidades.', 'Identificar una paleta inicial equilibrada.', 'Explorar colores cálidos, fríos y complementarios.', 'Crear un pequeño mapa personal de color.', 'published'),
  ('watercolor', 3, 'Agua, papel y transparencias', '18 min', 'Descubre cómo dialogan el agua y el papel para crear veladuras luminosas.', null, 'Agua, papel y', 'transparencias', 'Observa cómo cambia el pigmento con cada cantidad de agua y construye capas ligeras que dejen respirar el papel.', 'Deja pasar la luz.', 'Confía en el agua.', 'Controlar la proporción entre agua y pigmento.', 'Crear lavados planos y degradados suaves.', 'Superponer veladuras sin perder luminosidad.', 'published'),
  ('watercolor', 4, 'Pinceles y gestos esenciales', '16 min', 'Practica presión, dirección y ritmo con ejercicios breves de pincelada.', null, 'Pinceles y gestos', 'esenciales', 'Convierte cada movimiento de la mano en una marca expresiva mediante cambios de presión, dirección, velocidad y humedad.', 'Suelta la mano.', 'Escucha el gesto.', 'Reconocer punta, vientre y filo del pincel.', 'Variar presión para crear trazos distintos.', 'Practicar ritmo y dirección sin buscar perfección.', 'published'),
  ('watercolor', 5, 'Mezclas que cuentan historias', '20 min', 'Crea una biblioteca personal de mezclas, matices y pequeños hallazgos.', null, 'Mezclas que cuentan', 'historias', 'Combina pigmentos con intención y registra matices inesperados para comenzar tu propia biblioteca sensible de color.', 'Mezcla despacio.', 'Guarda el hallazgo.', 'Crear mezclas limpias con dos y tres pigmentos.', 'Modificar temperatura, valor y saturación.', 'Registrar fórmulas de color para volver a ellas.', 'published'),
  ('watercolor', 6, 'Hojas, tallos y formas botánicas', '24 min', 'Simplifica la naturaleza en formas orgánicas llenas de movimiento.', null, 'Hojas, tallos y', 'formas botánicas', 'Simplifica lo que observas y deja que el agua haga parte del trabajo. Construye formas orgánicas con ritmo, transparencia y movimiento.', 'Observa primero.', 'Pinta después.', 'Reducir hojas y ramas a gestos simples.', 'Variar presión y cantidad de agua.', 'Crear una composición botánica con movimiento.', 'published'),
  ('watercolor', 7, 'Flores sueltas, sin perfeccionismo', '22 min', 'Pinta flores expresivas con capas húmedas, bordes suaves y libertad.', null, 'Flores sueltas,', 'sin perfeccionismo', 'Construye flores a partir de manchas, pétalos sugeridos y centros espontáneos, dejando espacio para que el agua sorprenda.', 'Sugiere la flor.', 'No la controles.', 'Construir pétalos con uno o dos gestos.', 'Combinar bordes definidos y bordes suaves.', 'Agrupar flores sin perder frescura.', 'published'),
  ('watercolor', 8, 'Composición y espacios de calma', '19 min', 'Equilibra peso, contraste y vacío antes de comenzar tu pieza final.', null, 'Composición y', 'espacios de calma', 'Ordena formas, pesos y vacíos para guiar la mirada y permitir que cada elemento tenga espacio para respirar.', 'Equilibra la forma.', 'Respeta el vacío.', 'Distribuir puntos de interés en el papel.', 'Usar el espacio negativo como elemento activo.', 'Crear equilibrio mediante escala y contraste.', 'published'),
  ('watercolor', 9, 'Proyecto final: jardín íntimo', '32 min', 'Integra lo aprendido en una ilustración botánica con intención propia.', null, 'Proyecto final:', 'jardín íntimo', 'Reúne color, transparencias, gestos y composición en una pieza botánica personal que cuente algo de tu manera de mirar.', 'Integra lo aprendido.', 'Hazlo tuyo.', 'Planear una composición botánica completa.', 'Construir profundidad mediante capas y valores.', 'Tomar decisiones personales de color y gesto.', 'published'),
  ('watercolor', 10, 'Cierre, cuidado y próximos trazos', '11 min', 'Conserva tus materiales, revisa tu avance y diseña tu siguiente práctica.', null, 'Cierre, cuidado y', 'próximos trazos', 'Cuida tus herramientas, reconoce lo que cambió durante el curso y prepara una práctica creativa que pueda continuar contigo.', 'Cuida lo creado.', 'Continúa el camino.', 'Limpiar y conservar pinceles y materiales.', 'Revisar el proceso sin juzgar el resultado.', 'Diseñar un ritual breve para seguir pintando.', 'published')
on conflict (course_id, position) do nothing;

alter table public.courses enable row level security;
alter table public.course_lessons enable row level security;
alter table public.course_enrollments enable row level security;

drop policy if exists "Published courses are public" on public.courses;
create policy "Published courses are public" on public.courses for select
using (status in ('published', 'coming_soon') or public.is_admin());

drop policy if exists "Admins manage courses" on public.courses;
create policy "Admins manage courses" on public.courses for all to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Published lessons are public" on public.course_lessons;
create policy "Published lessons are public" on public.course_lessons for select
using (status = 'published' or public.is_admin());

drop policy if exists "Admins manage lessons" on public.course_lessons;
create policy "Admins manage lessons" on public.course_lessons for all to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Users read own enrollments" on public.course_enrollments;
create policy "Users read own enrollments" on public.course_enrollments for select to authenticated
using (user_id = (select auth.uid()) or public.is_admin());

drop policy if exists "Admins manage enrollments" on public.course_enrollments;
create policy "Admins manage enrollments" on public.course_enrollments for all to authenticated
using (public.is_admin()) with check (public.is_admin());

create or replace function public.admin_list_students()
returns table (user_id uuid, email text, full_name text, created_at timestamptz, course_ids text[])
language sql
security definer
set search_path = ''
as $$
  select
    users.id,
    users.email::text,
    profiles.full_name,
    users.created_at,
    coalesce(array_agg(enrollments.course_id order by enrollments.course_id) filter (where enrollments.course_id is not null), '{}'::text[])
  from auth.users as users
  left join public.profiles as profiles on profiles.id = users.id
  left join public.course_enrollments as enrollments on enrollments.user_id = users.id
  where public.is_admin()
  group by users.id, users.email, profiles.full_name, users.created_at
  order by users.created_at desc;
$$;

create or replace function public.admin_set_course_access(target_email text, target_course_id text, grant_access boolean default true)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_user_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Administrator access required';
  end if;

  select id into target_user_id from auth.users where lower(email) = lower(target_email) limit 1;
  if target_user_id is null then raise exception 'No account exists for this email'; end if;
  if not exists (select 1 from public.courses where id = target_course_id) then raise exception 'Course not found'; end if;

  if grant_access then
    insert into public.course_enrollments (user_id, course_id, source, granted_by)
    values (target_user_id, target_course_id, 'admin', auth.uid())
    on conflict (user_id, course_id) do nothing;
  else
    delete from public.course_enrollments where user_id = target_user_id and course_id = target_course_id;
  end if;
end;
$$;

revoke all on function public.admin_list_students() from public;
revoke all on function public.admin_set_course_access(text, text, boolean) from public;
grant execute on function public.admin_list_students() to authenticated;
grant execute on function public.admin_set_course_access(text, text, boolean) to authenticated;
