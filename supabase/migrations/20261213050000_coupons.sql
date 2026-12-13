-- Coupon codes. The discount is always worked out in the database (in
-- place_order), never trusted from the app.

create table public.coupons (
  code text primary key check (code = upper(code) and code ~ '^[A-Z0-9_-]{3,20}$'),
  description text,
  kind text not null check (kind in ('percent', 'flat')),
  value int not null check (value > 0),             -- percent (1-90) or paise
  max_discount_paise int check (max_discount_paise > 0),
  min_order_paise int not null default 0,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  usage_limit int check (usage_limit > 0),           -- across all customers
  per_user_limit int not null default 1 check (per_user_limit > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  check (kind <> 'percent' or value <= 90)
);

alter table public.orders
  add column coupon_code text references public.coupons (code) on update cascade,
  add column discount_paise int not null default 0 check (discount_paise >= 0);

-- Admins manage coupons; customers can't list them (codes stay private).
alter table public.coupons enable row level security;
create policy "admin coupons" on public.coupons
  for all using (public.is_admin()) with check (public.is_admin());
grant select, insert, update, delete on public.coupons to authenticated;
grant all on public.coupons to service_role;

-- Returns the discount for a code, or raises a friendly P0001 error.
-- Orders that were cancelled (including unpaid ones that expired) don't count.
create function public.coupon_discount(p_code text, p_user_id uuid, p_subtotal int, p_lock boolean default false)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.coupons;
  v_used int;
  v_mine int;
  v_discount int;
begin
  if p_lock then
    select * into v from public.coupons where code = upper(trim(p_code)) for update;
  else
    select * into v from public.coupons where code = upper(trim(p_code));
  end if;
  if not found or not v.is_active or v.starts_at > now() then
    raise exception 'This coupon code is not valid' using errcode = 'P0001';
  end if;
  if v.ends_at is not null and v.ends_at < now() then
    raise exception 'This coupon has expired' using errcode = 'P0001';
  end if;
  if p_subtotal < v.min_order_paise then
    raise exception 'Add items worth Rs % more to use this coupon',
      trim(to_char((v.min_order_paise - p_subtotal) / 100.0, 'FM999999990.##')) using errcode = 'P0001';
  end if;

  select count(*) filter (where true), count(*) filter (where user_id = p_user_id)
    into v_used, v_mine
    from public.orders
   where coupon_code = v.code and status not in ('cancelled', 'refunded');
  if v.usage_limit is not null and v_used >= v.usage_limit then
    raise exception 'This coupon has been fully used' using errcode = 'P0001';
  end if;
  if v_mine >= v.per_user_limit then
    raise exception 'You have already used this coupon' using errcode = 'P0001';
  end if;

  v_discount := case v.kind
    when 'percent' then (p_subtotal * v.value) / 100
    else v.value
  end;
  if v.max_discount_paise is not null then
    v_discount := least(v_discount, v.max_discount_paise);
  end if;
  return least(v_discount, p_subtotal);
end;
$$;
revoke execute on function public.coupon_discount(text, uuid, int, boolean) from public, anon, authenticated;
grant execute on function public.coupon_discount(text, uuid, int, boolean) to service_role;

-- For the checkout screen: shows what a code would take off. Not binding.
create function public.preview_coupon(p_code text, p_subtotal int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_discount int;
begin
  if auth.uid() is null then
    raise exception 'Please sign in' using errcode = 'P0001';
  end if;
  v_discount := public.coupon_discount(p_code, auth.uid(), p_subtotal);
  return jsonb_build_object(
    'code', upper(trim(p_code)),
    'discount_paise', v_discount,
    'description', (select description from public.coupons where code = upper(trim(p_code)))
  );
end;
$$;
revoke execute on function public.preview_coupon(text, int) from public, anon;
grant execute on function public.preview_coupon(text, int) to authenticated;

-- place_order gains an optional coupon. Shipping is still based on the
-- subtotal before the discount, so a coupon never takes away free delivery.
drop function public.place_order(uuid, jsonb, jsonb);
create function public.place_order(p_user_id uuid, p_items jsonb, p_address jsonb, p_coupon text default null)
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
  v_discount int := 0;
  v_code text := nullif(upper(trim(coalesce(p_coupon, ''))), '');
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

  if v_code is not null then
    -- Locks the coupon row so two orders can't both take its last use.
    v_discount := public.coupon_discount(v_code, p_user_id, v_subtotal, true);
  end if;

  update public.orders
     set subtotal_paise = v_subtotal,
         coupon_code = v_code,
         discount_paise = v_discount,
         shipping_paise = public.shipping_fee(v_subtotal),
         total_paise = v_subtotal - v_discount + public.shipping_fee(v_subtotal)
   where id = v_order.id
  returning * into v_order;

  return v_order;
end;
$$;
revoke execute on function public.place_order(uuid, jsonb, jsonb, text) from public, anon, authenticated;
grant execute on function public.place_order(uuid, jsonb, jsonb, text) to service_role;
