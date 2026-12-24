-- Night check-ins saved by the web client with the UTC day instead of the local day.
-- created_at is the real instant, so its day in Mexico City is the correct date.
-- Rows whose correct day already has a check-in are skipped, because moving them
-- would break the (project_id, date) unique constraint; those need a manual merge.
update public.check_ins c
set date = (c.created_at at time zone 'America/Mexico_City')::date
where c.date <> (c.created_at at time zone 'America/Mexico_City')::date
  and not exists (
    select 1
    from public.check_ins o
    where o.project_id = c.project_id
      and o.date = (c.created_at at time zone 'America/Mexico_City')::date
  );