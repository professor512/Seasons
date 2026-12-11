-- Seasons: initial schema
-- Money is stored in paise (integer, 1 INR = 100 paise). Prices are GST-inclusive.

create extension if not exists pgcrypto;
create extension if not exists pg_cron;

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  phone text,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select p.is_admin from public.profiles p where p.id = auth.uid()), false);
$$;

-- ---------------------------------------------------------------------------
-- Catalog
-- ---------------------------------------------------------------------------
create table public.seasons (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  tagline text,
  banner_url text,
  accent_color text not null default '#C2410C',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  sort_order int not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  constraint seasons_window check (ends_at > starts_at)
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  season_id uuid references public.seasons (id) on delete set null,
  name text not null,
  description text,
  price_paise int not null check (price_paise >= 0),
  mrp_paise int check (mrp_paise is null or mrp_paise >= price_paise),
  gst_rate numeric(4, 2) not null default 18,
  hsn_code text,
  image_urls text[] not null default '{}',
  -- Optional overrides; when null the season's window applies.
  available_from timestamptz,
  available_until timestamptz,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_season_idx on public.products (season_id);

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  name text not null default 'Standard',
  sku text unique,
  price_paise int check (price_paise is null or price_paise >= 0), -- overrides product price
  stock int not null default 0 check (stock >= 0),
  sort_order int not null default 0
);
create index product_variants_product_idx on public.product_variants (product_id);

-- A product is live when it and its season are published and "now" is inside
-- its availability window. This is what makes seasonal items appear and
-- disappear on schedule without any cron job.
create function public.product_is_live(p public.products)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p.is_published
     and (p.season_id is null or coalesce(s.is_published, false))
     and now() >= coalesce(p.available_from, s.starts_at, '-infinity'::timestamptz)
     and now() <  coalesce(p.available_until, s.ends_at, 'infinity'::timestamptz)
  from (select 1) one
  left join public.seasons s on s.id = p.season_id;
$$;

-- ---------------------------------------------------------------------------
-- Customers
-- ---------------------------------------------------------------------------
create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  phone text not null check (phone ~ '^[6-9][0-9]{9}$'),
  line1 text not null,
  line2 text,
  city text not null,
  state text not null,
  pincode text not null check (pincode ~ '^[1-9][0-9]{5}$'),
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create index addresses_user_idx on public.addresses (user_id);

-- ---------------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------------
create type public.order_status as enum (
  'pending_payment', -- stock reserved, waiting for Razorpay
  'paid',
  'packed',
  'shipped',
  'delivered',
  'cancelled',
  'refunded',
  'needs_review'     -- e.g. payment captured after the reservation expired
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id),
  status public.order_status not null default 'pending_payment',
  subtotal_paise int not null,
  shipping_paise int not null,
  total_paise int not null,
  shipping_address jsonb not null,
  razorpay_order_id text unique,
  razorpay_payment_id text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_user_idx on public.orders (user_id, created_at desc);
create index orders_status_idx on public.orders (status, created_at);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  variant_id uuid references public.product_variants (id) on delete set null,
  product_name text not null,
  variant_name text not null,
  image_url text,
  unit_price_paise int not null,
  gst_rate numeric(4, 2) not null,
  quantity int not null check (quantity > 0),
  line_total_paise int not null
);
create index order_items_order_idx on public.order_items (order_id);

create function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();
create trigger orders_touch before update on public.orders
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Checkout functions (called only by Edge Functions with the service role)
-- ---------------------------------------------------------------------------

-- Free shipping at or above Rs 999, otherwise Rs 79.
create function public.shipping_fee(subtotal_paise int)
returns int language sql immutable as $$
  select case when subtotal_paise >= 99900 then 0 else 7900 end;
$$;

-- Prices come from the database, never from the app. Stock is reserved here
-- and released by expire_pending_orders() if payment never arrives.
create function public.place_order(p_user_id uuid, p_items jsonb, p_address jsonb)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_item jsonb;
  v_variant public.product_variants;
  v_product public.products;
  v_qty int;
  v_price int;
  v_subtotal int := 0;
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Cart is empty' using errcode = 'P0001';
  end if;

  insert into public.orders (user_id, subtotal_paise, shipping_paise, total_paise, shipping_address)
  values (p_user_id, 0, 0, 0, p_address)
  returning * into v_order;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item ->> 'quantity')::int;
    if v_qty is null or v_qty < 1 or v_qty > 20 then
      raise exception 'Invalid quantity' using errcode = 'P0001';
    end if;

    select * into v_variant from public.product_variants
      where id = (v_item ->> 'variant_id')::uuid
      for update;
    if not found then
      raise exception 'Item no longer exists' using errcode = 'P0001';
    end if;

    select * into v_product from public.products where id = v_variant.product_id;
    if not public.product_is_live(v_product) then
      raise exception '% is no longer available', v_product.name using errcode = 'P0001';
    end if;
    if v_variant.stock < v_qty then
      raise exception 'Only % left of %', v_variant.stock, v_product.name using errcode = 'P0001';
    end if;

    update public.product_variants set stock = stock - v_qty where id = v_variant.id;

    v_price := coalesce(v_variant.price_paise, v_product.price_paise);
    v_subtotal := v_subtotal + v_price * v_qty;

    insert into public.order_items (
      order_id, product_id, variant_id, product_name, variant_name, image_url,
      unit_price_paise, gst_rate, quantity, line_total_paise
    ) values (
      v_order.id, v_product.id, v_variant.id, v_product.name, v_variant.name,
      v_product.image_urls[1], v_price, v_product.gst_rate, v_qty, v_price * v_qty
    );
  end loop;

  update public.orders
     set subtotal_paise = v_subtotal,
         shipping_paise = public.shipping_fee(v_subtotal),
         total_paise = v_subtotal + public.shipping_fee(v_subtotal)
   where id = v_order.id
  returning * into v_order;

  return v_order;
end;
$$;

create function public.release_order_stock(p_order_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.product_variants v
     set stock = v.stock + i.quantity
    from public.order_items i
   where i.order_id = p_order_id and i.variant_id = v.id;
$$;

create function public.cancel_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.orders set status = 'cancelled'
   where id = p_order_id and status = 'pending_payment';
  if found then
    perform public.release_order_stock(p_order_id);
  end if;
end;
$$;

-- Idempotent: safe to call from both the app's verify step and the webhook.
create function public.mark_order_paid(p_razorpay_order_id text, p_payment_id text)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
begin
  select * into v_order from public.orders
   where razorpay_order_id = p_razorpay_order_id
   for update;
  if not found then
    raise exception 'Unknown Razorpay order %', p_razorpay_order_id;
  end if;

  if v_order.status = 'pending_payment' then
    update public.orders
       set status = 'paid', razorpay_payment_id = p_payment_id, paid_at = now()
     where id = v_order.id
    returning * into v_order;
  elsif v_order.status = 'cancelled' then
    -- Paid after the reservation expired: stock was released, a human decides.
    update public.orders
       set status = 'needs_review', razorpay_payment_id = p_payment_id, paid_at = now()
     where id = v_order.id
    returning * into v_order;
  end if;

  return v_order;
end;
$$;

create function public.expire_pending_orders()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_count int := 0;
begin
  for v_id in
    select id from public.orders
     where status = 'pending_payment' and created_at < now() - interval '30 minutes'
     for update skip locked
  loop
    perform public.cancel_order(v_id);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

revoke execute on function public.place_order(uuid, jsonb, jsonb) from public, anon, authenticated;
revoke execute on function public.release_order_stock(uuid) from public, anon, authenticated;
revoke execute on function public.cancel_order(uuid) from public, anon, authenticated;
revoke execute on function public.mark_order_paid(text, text) from public, anon, authenticated;
revoke execute on function public.expire_pending_orders() from public, anon, authenticated;
grant execute on function public.place_order(uuid, jsonb, jsonb) to service_role;
grant execute on function public.cancel_order(uuid) to service_role;
grant execute on function public.mark_order_paid(text, text) to service_role;
grant execute on function public.expire_pending_orders() to service_role;

select cron.schedule(
  'expire-pending-orders',
  '*/5 * * * *',
  $$select public.expire_pending_orders()$$
);

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.seasons enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.addresses enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- Profiles: users read and edit their own (but cannot make themselves admin).
create policy "own profile read" on public.profiles
  for select using (id = auth.uid() or public.is_admin());
create policy "own profile update" on public.profiles
  for update using (id = auth.uid())
  with check (id = auth.uid() and is_admin = public.is_admin());
create policy "admin manage profiles" on public.profiles
  for all using (public.is_admin()) with check (public.is_admin());

-- Catalog: everyone sees published seasons (including upcoming ones, for
-- "coming soon" teasers) and only live products. Admins see everything.
create policy "public seasons" on public.seasons
  for select using (is_published or public.is_admin());
create policy "admin seasons" on public.seasons
  for all using (public.is_admin()) with check (public.is_admin());

create policy "live products" on public.products
  for select using (public.product_is_live(products) or public.is_admin());
create policy "admin products" on public.products
  for all using (public.is_admin()) with check (public.is_admin());

create policy "variants of visible products" on public.product_variants
  for select using (exists (select 1 from public.products p where p.id = product_id));
create policy "admin variants" on public.product_variants
  for all using (public.is_admin()) with check (public.is_admin());

-- Addresses: owner only.
create policy "own addresses" on public.addresses
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Orders: customers read their own; only the service role creates or pays them.
create policy "own orders" on public.orders
  for select using (user_id = auth.uid() or public.is_admin());
create policy "admin update orders" on public.orders
  for update using (public.is_admin()) with check (public.is_admin());

create policy "own order items" on public.order_items
  for select using (exists (select 1 from public.orders o where o.id = order_id));

-- ---------------------------------------------------------------------------
-- Storage bucket for product images (public read, admin write)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('product-images', 'product-images', true)
on conflict (id) do nothing;

create policy "admin upload product images" on storage.objects
  for insert with check (bucket_id = 'product-images' and public.is_admin());
create policy "admin update product images" on storage.objects
  for update using (bucket_id = 'product-images' and public.is_admin());
create policy "admin delete product images" on storage.objects
  for delete using (bucket_id = 'product-images' and public.is_admin());
