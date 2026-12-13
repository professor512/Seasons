-- Delivery estimates by PIN code. The store sets zones by PIN prefix
-- ('411' = Pune city, '4' = west India, '' = everywhere else). The longest
-- matching prefix wins. A zone can also mark an area as not delivered to.

create table public.delivery_zones (
  prefix text primary key check (prefix ~ '^[0-9]{0,6}$'),
  label text not null,
  days_min int not null check (days_min >= 0),
  days_max int not null,
  is_serviceable boolean not null default true,
  check (days_max >= days_min)
);
insert into public.delivery_zones (prefix, label, days_min, days_max)
values ('', 'Rest of India', 4, 7)
on conflict do nothing;

alter table public.delivery_zones enable row level security;
create policy "read zones" on public.delivery_zones for select using (true);
create policy "admin zones" on public.delivery_zones
  for all using (public.is_admin()) with check (public.is_admin());
grant select on public.delivery_zones to anon, authenticated;
grant insert, update, delete on public.delivery_zones to authenticated;
grant all on public.delivery_zones to service_role;

create function public.check_pincode(p_pincode text)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select case
    when p_pincode !~ '^[1-9][0-9]{5}$' then jsonb_build_object('valid', false)
    else coalesce((
      select jsonb_build_object(
        'valid', true,
        'serviceable', z.is_serviceable,
        'label', z.label,
        'days_min', z.days_min,
        'days_max', z.days_max
      )
      from public.delivery_zones z
      where p_pincode like z.prefix || '%'
      order by length(z.prefix) desc
      limit 1
    ), jsonb_build_object('valid', true, 'serviceable', false))
  end;
$$;
grant execute on function public.check_pincode(text) to anon, authenticated, service_role;

-- Refuse orders to areas marked as not delivered.
create function public.check_order_pincode()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not coalesce((public.check_pincode(new.shipping_address ->> 'pincode') ->> 'serviceable')::boolean, false) then
    raise exception 'Sorry, we do not deliver to PIN code % yet', new.shipping_address ->> 'pincode'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger orders_check_pincode before insert on public.orders
  for each row execute function public.check_order_pincode();
