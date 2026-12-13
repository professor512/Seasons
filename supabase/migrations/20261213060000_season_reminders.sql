-- "Remind me" for upcoming seasons: a push when the season goes live.

create table public.season_reminders (
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  season_id uuid not null references public.seasons (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, season_id)
);
alter table public.season_reminders enable row level security;
create policy "own season reminders" on public.season_reminders
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, delete on public.season_reminders to authenticated;
grant all on public.season_reminders to service_role;

alter table public.seasons add column reminders_sent_at timestamptz;

-- Every 10 minutes: for each published season that has started and has people
-- waiting, ask notify-season to send the pushes. Each season is sent once.
create function public.send_season_reminders()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
  v_season record;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'project_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'notify_secret';
  if v_url is null or v_secret is null then
    return;
  end if;
  for v_season in
    select s.id from public.seasons s
     where s.is_published and s.starts_at <= now() and s.ends_at > now()
       and s.reminders_sent_at is null
       and exists (select 1 from public.season_reminders r where r.season_id = s.id)
     for update skip locked
  loop
    update public.seasons set reminders_sent_at = now() where id = v_season.id;
    perform net.http_post(
      url := v_url || '/functions/v1/notify-season',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-notify-secret', v_secret),
      body := jsonb_build_object('season_id', v_season.id)
    );
  end loop;
end;
$$;
revoke execute on function public.send_season_reminders() from public, anon, authenticated;
grant execute on function public.send_season_reminders() to service_role;

select cron.schedule('season-reminders', '*/10 * * * *', $$select public.send_season_reminders()$$);
