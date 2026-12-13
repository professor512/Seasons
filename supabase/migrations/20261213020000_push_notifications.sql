-- Push notifications for order updates.
--
-- The app registers each device's Expo push token. When an order's status
-- changes (a new order_events row), a trigger calls the notify-order Edge
-- Function, which sends the push. The trigger needs two Vault secrets, set
-- once in the SQL editor (see README):
--   select vault.create_secret('https://<ref>.supabase.co', 'project_url');
--   select vault.create_secret('<random string>', 'notify_secret');
-- Until they exist the trigger does nothing, so orders are never blocked.

create extension if not exists pg_net with schema extensions;

create table public.push_tokens (
  token text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  platform text not null check (platform in ('ios', 'android')),
  updated_at timestamptz not null default now()
);
create index push_tokens_user_idx on public.push_tokens (user_id);

alter table public.push_tokens enable row level security;
create policy "own push tokens" on public.push_tokens
  for select using (user_id = auth.uid());

-- A device belongs to whoever signed in on it last, so these run as definer:
-- re-registering moves the token to the new account.
create function public.register_push_token(p_token text, p_platform text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.push_tokens (token, user_id, platform)
  values (p_token, auth.uid(), p_platform)
  on conflict (token) do update
    set user_id = excluded.user_id, platform = excluded.platform, updated_at = now();
$$;

create function public.unregister_push_token(p_token text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.push_tokens where token = p_token and user_id = auth.uid();
$$;

revoke execute on function public.register_push_token(text, text) from public, anon;
revoke execute on function public.unregister_push_token(text) from public, anon;
grant execute on function public.register_push_token(text, text) to authenticated;
grant execute on function public.unregister_push_token(text) to authenticated;

grant select on public.push_tokens to authenticated;
grant all on public.push_tokens to service_role;

create function public.notify_order_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  if new.status not in ('paid', 'packed', 'shipped', 'delivered', 'cancelled', 'refunded') then
    return new;
  end if;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'project_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'notify_secret';
  if v_url is null or v_secret is null then
    return new;
  end if;
  -- pg_net is asynchronous: the request is sent after this transaction commits.
  perform net.http_post(
    url := v_url || '/functions/v1/notify-order',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-notify-secret', v_secret),
    body := jsonb_build_object('event_id', new.id)
  );
  return new;
end;
$$;
revoke execute on function public.notify_order_event() from public, anon, authenticated;

create trigger order_events_notify after insert on public.order_events
  for each row execute function public.notify_order_event();
