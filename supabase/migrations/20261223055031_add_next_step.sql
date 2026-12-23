-- "Left off at": where to pick a project back up, and when that note was written
alter table public.projects
  add column next_step text,
  add column next_step_at timestamptz;