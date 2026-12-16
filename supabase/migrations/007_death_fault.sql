-- Soul Link dashboard: whose fault a death was. Empty = nobody's, or not filled in yet.
-- Safe to run more than once. Nothing existing changes.
alter table public.encounters add column if not exists fault text check (fault in ('p1', 'p2'));
