-- Wishlist and "notify me when back in stock".

create table public.wishlist_items (
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  product_id uuid not null references public.products (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

create table public.stock_alerts (
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  variant_id uuid not null references public.product_variants (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, variant_id)
);
create index stock_alerts_variant_idx on public.stock_alerts (variant_id);

alter table public.wishlist_items enable row level security;
alter table public.stock_alerts enable row level security;
create policy "own wishlist" on public.wishlist_items
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own stock alerts" on public.stock_alerts
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, delete on public.wishlist_items, public.stock_alerts to authenticated;
grant all on public.wishlist_items, public.stock_alerts to service_role;

-- When a sold-out option gets stock again, ask the notify-restock Edge
-- Function to alert everyone waiting. It deletes the alerts it sends, so each
-- person is told once. Uses the same Vault secrets as order notifications.
create function public.notify_restock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  if not (old.stock = 0 and new.stock > 0) then
    return new;
  end if;
  if not exists (select 1 from public.stock_alerts where variant_id = new.id) then
    return new;
  end if;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'project_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'notify_secret';
  if v_url is null or v_secret is null then
    return new;
  end if;
  perform net.http_post(
    url := v_url || '/functions/v1/notify-restock',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-notify-secret', v_secret),
    body := jsonb_build_object('variant_id', new.id)
  );
  return new;
end;
$$;
revoke execute on function public.notify_restock() from public, anon, authenticated;

create trigger product_variants_restock after update of stock on public.product_variants
  for each row execute function public.notify_restock();
