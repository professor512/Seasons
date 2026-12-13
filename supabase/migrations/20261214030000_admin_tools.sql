-- Admin tools: low-stock alerts and the customer list.

-- Low-stock alerts ---------------------------------------------------------
-- Each option has its own threshold (default 5). When an order or an edit
-- takes stock from above the threshold to at or below it, admins get a push
-- and the seller gets an email. Restocking above the threshold re-arms it.
alter table public.product_variants
  add column low_stock_threshold int not null default 5 check (low_stock_threshold >= 0);

create function public.notify_low_stock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  if not (old.stock > new.low_stock_threshold and new.stock <= new.low_stock_threshold) then
    return new;
  end if;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'project_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'notify_secret';
  if v_url is null or v_secret is null then
    return new;
  end if;
  perform net.http_post(
    url := v_url || '/functions/v1/notify-low-stock',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-notify-secret', v_secret),
    body := jsonb_build_object('variant_id', new.id)
  );
  return new;
end;
$$;
revoke execute on function public.notify_low_stock() from public, anon, authenticated;

create trigger product_variants_low_stock after update of stock on public.product_variants
  for each row execute function public.notify_low_stock();

-- Options at or below their threshold, for the admin screen.
create function public.low_stock_variants()
returns table (
  variant_id uuid,
  variant_name text,
  stock int,
  low_stock_threshold int,
  product_id uuid,
  product_name text,
  image_url text
)
language sql
stable
security definer
set search_path = ''
as $$
  select v.id, v.name, v.stock, v.low_stock_threshold, p.id, p.name, p.image_urls[1]
  from public.product_variants v
  join public.products p on p.id = v.product_id
  where public.is_admin() and v.stock <= v.low_stock_threshold
  order by v.stock, p.name, v.sort_order;
$$;
revoke execute on function public.low_stock_variants() from public, anon;
grant execute on function public.low_stock_variants() to authenticated;

-- Customer list ------------------------------------------------------------
-- Everyone who has signed up, with what they have bought. Paid orders count
-- towards spend; cancelled, refunded and unpaid ones don't.
create function public.admin_customers(p_search text default null)
returns table (
  user_id uuid,
  full_name text,
  email text,
  phone text,
  joined_at timestamptz,
  orders bigint,
  spent_paise bigint,
  last_order_at timestamptz,
  city text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  return query
  with paid as (
    select o.user_id,
           count(*) as orders,
           sum(o.total_paise)::bigint as spent_paise,
           max(o.created_at) as last_order_at,
           (array_agg(o.shipping_address ->> 'city' order by o.created_at desc))[1] as city,
           (array_agg(o.shipping_address ->> 'name' order by o.created_at desc))[1] as ship_name,
           (array_agg(o.shipping_address ->> 'phone' order by o.created_at desc))[1] as ship_phone
    from public.orders o
    where o.status in ('paid', 'packed', 'shipped', 'delivered', 'needs_review')
    group by o.user_id
  )
  select u.id,
         coalesce(nullif(pr.full_name, ''), pd.ship_name),
         u.email::text,
         coalesce(nullif(pr.phone, ''), pd.ship_phone),
         u.created_at,
         coalesce(pd.orders, 0),
         coalesce(pd.spent_paise, 0)::bigint,
         pd.last_order_at,
         pd.city
  from auth.users u
  left join public.profiles pr on pr.id = u.id
  left join paid pd on pd.user_id = u.id
  where coalesce(pr.is_admin, false) = false
    and (
      p_search is null or p_search = ''
      or u.email ilike '%' || p_search || '%'
      or coalesce(pr.full_name, pd.ship_name, '') ilike '%' || p_search || '%'
      or coalesce(pr.phone, pd.ship_phone, '') ilike '%' || p_search || '%'
    )
  order by coalesce(pd.spent_paise, 0) desc, u.created_at desc
  limit 500;
end;
$$;
revoke execute on function public.admin_customers(text) from public, anon;
grant execute on function public.admin_customers(text) to authenticated;
