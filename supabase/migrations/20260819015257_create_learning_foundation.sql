create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  summary text not null,
  level text not null check (level in ('Inicial', 'Intermedio', 'Avanzado')),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  created_at timestamptz not null default now()
);

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null,
  description text not null default '',
  position integer not null check (position > 0),
  duration_minutes integer check (duration_minutes is null or duration_minutes > 0),
  content text not null default '',
  is_preview boolean not null default false,
  unique (course_id, position)
);

create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  enrolled_at timestamptz not null default now(),
  unique (user_id, course_id)
);

create table public.lesson_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create index enrollments_user_id_idx on public.enrollments(user_id);
create index enrollments_course_id_idx on public.enrollments(course_id);
create index lessons_course_id_idx on public.lessons(course_id);
create index lesson_progress_user_id_idx on public.lesson_progress(user_id);

alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.lessons enable row level security;
alter table public.enrollments enable row level security;
alter table public.lesson_progress enable row level security;

revoke all on public.profiles, public.courses, public.lessons, public.enrollments, public.lesson_progress from anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.courses, public.lessons to authenticated;
grant select, insert on public.enrollments to authenticated;
grant select, insert, update on public.lesson_progress to authenticated;

create policy "Users read own profile" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "Users update own profile" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "Authenticated users read published courses" on public.courses for select to authenticated using (status = 'published');
create policy "Enrolled users read lessons" on public.lessons for select to authenticated using (
  is_preview or exists (select 1 from public.enrollments e where e.course_id = lessons.course_id and e.user_id = (select auth.uid()))
);
create policy "Users read own enrollments" on public.enrollments for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users self enroll in published courses" on public.enrollments for insert to authenticated with check (
  (select auth.uid()) = user_id and exists (select 1 from public.courses c where c.id = course_id and c.status = 'published')
);
create policy "Users read own progress" on public.lesson_progress for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users create own progress" on public.lesson_progress for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users update own progress" on public.lesson_progress for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name) values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

insert into public.courses (slug, title, summary, level, status) values
('python-desde-cero', 'Python desde cero', 'Fundamentos de programación aplicados a un proyecto real.', 'Inicial', 'published'),
('sql-bases-de-datos', 'SQL y Bases de Datos', 'Modela y consulta información con criterio.', 'Inicial', 'published');

insert into public.lessons (course_id, title, description, position, duration_minutes, content, is_preview)
select id, 'Bienvenida y ruta de aprendizaje', 'Conoce el proyecto que construirás y cómo aprovechar la cohorte.', 1, 8, 'En esta lección conocerás el objetivo, la dinámica y el resultado esperado de la experiencia.', true from public.courses where slug = 'python-desde-cero';
insert into public.lessons (course_id, title, description, position, duration_minutes, content)
select id, 'Variables y tipos de datos', 'Representa información y empieza a resolver problemas.', 2, 22, 'Trabajaremos con valores, nombres claros y decisiones sobre el tipo de información.' from public.courses where slug = 'python-desde-cero';
insert into public.lessons (course_id, title, description, position, duration_minutes, content, is_preview)
select id, 'Cómo piensa una base de datos', 'Entiende tablas, registros y relaciones.', 1, 10, 'Una base de datos útil empieza con un modelo que representa bien el problema.', true from public.courses where slug = 'sql-bases-de-datos';
