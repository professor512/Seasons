-- Cancel and return requests. Customers ask from the app; an admin approves
-- (which refunds through Razorpay and can put the stock back) or rejects.

create table public.order_requests (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('cancel', 'return')),
  reason text not null check (length(reason) between 3 and 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_note text,
  refund_paise int check (refund_paise >= 0),
  razorpay_refund_id text,
  restocked boolean not null default false,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index order_requests_order_idx on public.order_requests (order_id);
create index order_requests_pending_idx on public.order_requests (created_at) where status = 'pending';
-- One open request per order.
create unique index order_requests_one_open on public.order_requests (order_id) where status = 'pending';

alter table public.order_requests enable row level security;
create policy "own or admin order requests" on public.order_requests
  for select using (user_id = auth.uid() or public.is_admin());
grant select on public.order_requests to authenticated;
grant all on public.order_requests to service_role;

-- Days after delivery that a return can be requested.
create function public.return_window_days()
returns int language sql immutable as $$ select 7 $$;

-- Customer: cancel before shipping, return within the window after delivery.
create function public.request_order_change(p_order_id uuid, p_kind text, p_reason text)
returns public.order_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_delivered timestamptz;
  v_req public.order_requests;
begin
  select * into v_order from public.orders where id = p_order_id and user_id = auth.uid();
  if not found then
    raise exception 'Order not found' using errcode = 'P0001';
  end if;
  if length(trim(coalesce(p_reason, ''))) < 3 then
    raise exception 'Please tell us the reason' using errcode = 'P0001';
  end if;

  if p_kind = 'cancel' then
    if v_order.status not in ('paid', 'packed') then
      raise exception 'This order can no longer be cancelled' using errcode = 'P0001';
    end if;
  elsif p_kind = 'return' then
    if v_order.status <> 'delivered' then
      raise exception 'Returns open once the order is delivered' using errcode = 'P0001';
    end if;
    select max(created_at) into v_delivered from public.order_events
     where order_id = p_order_id and status = 'delivered';
    if coalesce(v_delivered, v_order.updated_at) < now() - make_interval(days => public.return_window_days()) then
      raise exception 'The % day return window has closed', public.return_window_days() using errcode = 'P0001';
    end if;
  else
    raise exception 'Unknown request type' using errcode = 'P0001';
  end if;

  begin
    insert into public.order_requests (order_id, user_id, kind, reason)
    values (p_order_id, auth.uid(), p_kind, trim(p_reason))
    returning * into v_req;
  exception when unique_violation then
    raise exception 'You already have an open request for this order' using errcode = 'P0001';
  end;
  return v_req;
end;
$$;
revoke execute on function public.request_order_change(uuid, text, text) from public, anon;
grant execute on function public.request_order_change(uuid, text, text) to authenticated;

-- Called by the resolve-order-request Edge Function after any refund went
-- through. Locks the request so it is resolved once.
create function public.finish_order_request(
  p_request_id uuid, p_approve boolean, p_note text, p_refund_paise int, p_refund_id text, p_restock boolean
)
returns public.order_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.order_requests;
begin
  select * into v_req from public.order_requests where id = p_request_id for update;
  if not found or v_req.status <> 'pending' then
    raise exception 'Request is not pending' using errcode = 'P0001';
  end if;

  update public.order_requests
     set status = case when p_approve then 'approved' else 'rejected' end,
         admin_note = nullif(trim(coalesce(p_note, '')), ''),
         refund_paise = case when p_approve then p_refund_paise end,
         razorpay_refund_id = p_refund_id,
         restocked = p_approve and p_restock,
         resolved_at = now()
   where id = p_request_id
  returning * into v_req;

  if p_approve then
    if p_restock then
      perform public.release_order_stock(v_req.order_id);
    end if;
    update public.orders
       set status = case when coalesce(p_refund_paise, 0) > 0 then 'refunded' else 'cancelled' end::public.order_status
     where id = v_req.order_id;
  end if;
  return v_req;
end;
$$;
revoke execute on function public.finish_order_request(uuid, boolean, text, int, text, boolean) from public, anon, authenticated;
grant execute on function public.finish_order_request(uuid, boolean, text, int, text, boolean) to service_role;
