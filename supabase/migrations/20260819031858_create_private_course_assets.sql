insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'course-assets',
  'course-assets',
  false,
  104857600,
  array['video/mp4','video/webm','image/jpeg','image/png','image/webp','application/pdf','application/zip','text/plain']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create table public.course_assets (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  uploader_id uuid not null references auth.users(id) on delete restrict,
  storage_path text not null unique,
  title text not null check (char_length(title) between 1 and 180),
  kind text not null check (kind in ('video', 'image', 'document')),
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 104857600),
  created_at timestamptz not null default now()
);
create index course_assets_course_id_idx on public.course_assets(course_id);
create index course_assets_lesson_id_idx on public.course_assets(lesson_id);

alter table public.course_assets enable row level security;
revoke all on public.course_assets from anon, authenticated;
grant select, insert, delete on public.course_assets to authenticated;

create policy "Users read permitted course assets" on public.course_assets for select to authenticated
using (
  (select private.is_admin())
  or uploader_id = (select auth.uid())
  or exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = (select auth.uid()))
  or exists (select 1 from public.enrollments e where e.course_id = course_assets.course_id and e.user_id = (select auth.uid()))
);
create policy "Instructors register own course assets" on public.course_assets for insert to authenticated
with check (
  uploader_id = (select auth.uid())
  and exists (
    select 1 from public.lessons l join public.courses c on c.id = l.course_id
    where l.id = lesson_id and l.course_id = course_id and c.instructor_id = (select auth.uid())
  )
);
create policy "Instructors delete own course assets" on public.course_assets for delete to authenticated
using (exists (select 1 from public.courses c where c.id = course_id and c.instructor_id = (select auth.uid())));

create policy "Users download permitted course files" on storage.objects for select to authenticated
using (
  bucket_id = 'course-assets' and (
    (select private.is_admin())
    or exists (
      select 1 from public.courses c
      where c.id::text = (storage.foldername(name))[1]
        and (
          c.instructor_id = (select auth.uid())
          or exists (select 1 from public.enrollments e where e.course_id = c.id and e.user_id = (select auth.uid()))
        )
    )
  )
);
create policy "Instructors upload course files" on storage.objects for insert to authenticated
with check (
  bucket_id = 'course-assets'
  and exists (
    select 1 from public.courses c
    where c.id::text = (storage.foldername(name))[1] and c.instructor_id = (select auth.uid())
  )
);
create policy "Instructors delete course files" on storage.objects for delete to authenticated
using (
  bucket_id = 'course-assets'
  and exists (
    select 1 from public.courses c
    where c.id::text = (storage.foldername(name))[1] and c.instructor_id = (select auth.uid())
  )
);
