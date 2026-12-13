-- Order tracking: courier details on the order, and a history of every status
-- change so the app can show a timeline (and, later, send notifications).

alter table public.orders
  add column courier text,
  add column tracking_number text,
  add column tracking_url text check (tracking_url is null or tracking_url ~* '^https?://');

create table public.order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  status public.order_status not null,
  created_at timestamptz not null default now()
);
create index order_events_order_idx on public.order_events (order_id, created_at);

-- Written only by this trigger, so customers and admins can't forge history.
create function public.log_order_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.order_events (order_id, status) values (new.id, new.status);
  end if;
  return new;
end;
$$;
revoke execute on function public.log_order_status() from public, anon, authenticated;

create trigger orders_log_status after insert or update of status on public.orders
  for each row execute function public.log_order_status();

-- Backfill: one event per existing order for its current state.
insert into public.order_events (order_id, status, created_at)
select id, 'pending_payment', created_at from public.orders;
insert into public.order_events (order_id, status, created_at)
select id, 'paid', paid_at from public.orders where paid_at is not null;
insert into public.order_events (order_id, status, created_at)
select id, status, updated_at from public.orders
 where status not in ('pending_payment', 'paid');

alter table public.order_events enable row level security;
create policy "own order events" on public.order_events
  for select using (exists (select 1 from public.orders o where o.id = order_id));

grant select on public.order_events to authenticated;
grant all on public.order_events to service_role;
