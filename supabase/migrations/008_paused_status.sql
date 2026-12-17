-- Soul Link dashboard: a run can be on pause. Existing runs keep their status. Safe to run more than once.
alter table public.runs drop constraint if exists runs_status_check;
alter table public.runs add constraint runs_status_check check (status in ('active', 'paused', 'won', 'lost'));
