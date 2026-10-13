alter table public.live_sessions
  add column if not exists status text not null default 'scheduled';

alter table public.live_sessions
  drop constraint if exists live_sessions_status_check;

alter table public.live_sessions
  add constraint live_sessions_status_check
  check (status in ('scheduled', 'completed', 'cancelled'));

create index if not exists live_sessions_status_starts_at_idx
  on public.live_sessions(status, starts_at);
