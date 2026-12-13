-- Product categories (Food & Sweets, Electronics, ...). Seasons answer "when",
-- categories answer "what": a product has at most one of each.

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  -- Key into the app's icon list (src/constants/category-icons.ts).
  icon text not null default 'other',
  color text not null default '#C2410C',
  sort_order int not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.products
  add column category_id uuid references public.categories (id) on delete set null;
create index products_category_idx on public.products (category_id);

alter table public.categories enable row level security;

create policy "public categories" on public.categories
  for select using (is_published or public.is_admin());
create policy "admin categories" on public.categories
  for all using (public.is_admin()) with check (public.is_admin());

grant select on public.categories to anon, authenticated;
grant insert, update, delete on public.categories to authenticated;
grant select, insert, update, delete on public.categories to service_role;

-- Starter categories; edit or add more from the app's Store admin.
insert into public.categories (slug, name, icon, color, sort_order) values
  ('food-sweets', 'Food & Sweets', 'food', '#D97706', 1),
  ('decor-lights', 'Decor & Lights', 'decor', '#B91C1C', 2),
  ('electronics', 'Electronics', 'electronics', '#2563EB', 3),
  ('clothing', 'Clothing', 'clothing', '#7C3AED', 4),
  ('gifts', 'Gifts & Hampers', 'gifts', '#DB2777', 5),
  ('puja', 'Puja Essentials', 'puja', '#EA580C', 6),
  ('toys-games', 'Toys & Games', 'toys', '#059669', 7),
  ('home-kitchen', 'Home & Kitchen', 'home', '#0D9488', 8)
on conflict (slug) do nothing;
