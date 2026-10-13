-- Supporting indexes for activity and attendance foreign-key operations.
create index if not exists activities_created_by_idx
  on public.activities (created_by);

create index if not exists activities_lesson_id_idx
  on public.activities (lesson_id);

create index if not exists activity_submissions_reviewed_by_idx
  on public.activity_submissions (reviewed_by);

create index if not exists attendance_records_marked_by_idx
  on public.attendance_records (marked_by);
