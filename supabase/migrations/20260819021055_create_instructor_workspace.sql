alter table public.courses
  add column instructor_id uuid references auth.users(id) on delete set null;

create index courses_instructor_id_idx on public.courses(instructor_id);

create table public.modules (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 120),
  description text not null default '' check (char_length(description) <= 500),
  position integer not null check (position > 0),
  created_at timestamptz not null default now(),
  unique (course_id, position)
);

create index modules_course_id_idx on public.modules(course_id);

insert into public.modules (course_id, title, description, position)
select id, 'Fundamentos', 'Primer módulo de la experiencia.', 1
from public.courses;

alter table public.lessons add column module_id uuid references public.modules(id) on delete cascade;
update public.lessons l set module_id = m.id
from public.modules m where m.course_id = l.course_id and m.position = 1;
alter table public.lessons alter column module_id set not null;
alter table public.lessons drop constraint lessons_course_id_position_key;
alter table public.lessons add constraint lessons_module_id_position_key unique (module_id, position);
create index lessons_module_id_idx on public.lessons(module_id);

alter table public.modules enable row level security;
revoke all on public.modules from anon, authenticated;
grant select, insert, update, delete on public.modules to authenticated;
grant insert, update, delete on public.courses, public.lessons to authenticated;

drop policy "Authenticated users read published courses" on public.courses;
create policy "Users read published or owned courses" on public.courses
for select to authenticated
using (status = 'published' or instructor_id = (select auth.uid()));
create policy "Instructors create own courses" on public.courses
for insert to authenticated
with check (instructor_id = (select auth.uid()));
create policy "Instructors update own courses" on public.courses
for update to authenticated
using (instructor_id = (select auth.uid()))
with check (instructor_id = (select auth.uid()));
create policy "Instructors delete own courses" on public.courses
for delete to authenticated
using (instructor_id = (select auth.uid()));

create policy "Users read accessible modules" on public.modules
for select to authenticated
using (
  exists (
    select 1 from public.courses c
    where c.id = modules.course_id
      and (c.status = 'published' or c.instructor_id = (select auth.uid()))
  )
);
create policy "Instructors create modules in own courses" on public.modules
for insert to authenticated
with check (
  exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = (select auth.uid()))
);
create policy "Instructors update modules in own courses" on public.modules
for update to authenticated
using (exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = (select auth.uid())))
with check (exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = (select auth.uid())));
create policy "Instructors delete modules in own courses" on public.modules
for delete to authenticated
using (exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = (select auth.uid())));

drop policy "Enrolled users read lessons" on public.lessons;
create policy "Users read accessible lessons" on public.lessons
for select to authenticated
using (
  exists (select 1 from public.courses c where c.id = lessons.course_id and c.instructor_id = (select auth.uid()))
  or is_preview
  or exists (
    select 1 from public.enrollments e
    where e.course_id = lessons.course_id and e.user_id = (select auth.uid())
  )
);
create policy "Instructors create lessons in own courses" on public.lessons
for insert to authenticated
with check (
  exists (
    select 1 from public.modules m
    join public.courses c on c.id = m.course_id
    where m.id = module_id and c.id = course_id and c.instructor_id = (select auth.uid())
  )
);
create policy "Instructors update lessons in own courses" on public.lessons
for update to authenticated
using (exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = (select auth.uid())))
with check (
  exists (
    select 1 from public.modules m
    join public.courses c on c.id = m.course_id
    where m.id = module_id and c.id = course_id and c.instructor_id = (select auth.uid())
  )
);
create policy "Instructors delete lessons in own courses" on public.lessons
for delete to authenticated
using (exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = (select auth.uid())));
