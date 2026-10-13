alter table public.course_assets
  add column if not exists status text not null default 'published'
    check (status in ('published', 'hidden')),
  add column if not exists updated_at timestamptz not null default now();

grant update on public.course_assets to authenticated;

drop policy if exists "Users read permitted course assets" on public.course_assets;
drop policy if exists "Assigned instructors read course assets" on public.course_assets;
drop policy if exists "Active members read assigned course assets" on public.course_assets;
drop policy if exists "Assigned instructors update course assets" on public.course_assets;
drop policy if exists "Assigned instructors delete own course assets" on public.course_assets;

create policy "Users read permitted course assets"
on public.course_assets
for select
to authenticated
using (
  (select private.is_admin())
  or (select private.is_assigned_course_instructor(course_id))
  or (
    status = 'published'
    and (select private.is_active_course_member(course_id))
  )
);

create policy "Assigned instructors update course assets"
on public.course_assets
for update
to authenticated
using (
  (select private.is_admin())
  or (select private.is_assigned_course_instructor(course_id))
)
with check (
  (select private.is_admin())
  or (select private.is_assigned_course_instructor(course_id))
);

create policy "Assigned instructors delete course assets"
on public.course_assets
for delete
to authenticated
using (
  (select private.is_admin())
  or (select private.is_assigned_course_instructor(course_id))
);

drop policy if exists "Users download permitted course files" on storage.objects;

create policy "Users download permitted course files"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'course-assets'
  and (
    (select private.is_admin())
    or exists (
      select 1
      from public.course_assets asset
      where asset.storage_path = storage.objects.name
        and (
          (select private.is_assigned_course_instructor(asset.course_id))
          or (
            asset.status = 'published'
            and (select private.is_active_course_member(asset.course_id))
          )
        )
    )
  )
);

alter table public.course_recordings
  drop constraint if exists course_recordings_youtube_url_check;

alter table public.course_recordings
  add constraint course_recordings_external_url_check
    check (char_length(youtube_url) <= 2000 and youtube_url ~ '^https://[^[:space:]]+$'),
  add column if not exists provider text not null default 'external'
    check (provider in ('youtube', 'drive', 'vimeo', 'external')),
  add column if not exists status text not null default 'published'
    check (status in ('published', 'hidden')),
  add column if not exists updated_at timestamptz not null default now();

update public.course_recordings
set provider = case
  when youtube_url ~* '^https://([^/]+\.)?(youtube\.com|youtu\.be)/' then 'youtube'
  when youtube_url ~* '^https://([^/]+\.)?drive\.google\.com/' then 'drive'
  when youtube_url ~* '^https://([^/]+\.)?vimeo\.com/' then 'vimeo'
  else 'external'
end;

create index if not exists course_recordings_cohort_status_published_idx
  on public.course_recordings(cohort_id, status, published_at desc);

drop policy if exists "Users read permitted recordings" on public.course_recordings;

create policy "Users read permitted recordings"
on public.course_recordings
for select
to authenticated
using (
  (select private.is_admin())
  or exists (
    select 1
    from public.cohort_instructors instructor
    where instructor.cohort_id = course_recordings.cohort_id
      and instructor.user_id = (select auth.uid())
  )
  or (
    status = 'published'
    and exists (
      select 1
      from public.cohort_memberships membership
      where membership.cohort_id = course_recordings.cohort_id
        and membership.user_id = (select auth.uid())
        and membership.status = 'active'
    )
  )
);

comment on table public.course_recordings is
  'External recording links for completed live classes, including YouTube, Drive, Vimeo and other HTTPS providers.';
