-- Newer Supabase projects no longer expose new tables to the Data API
-- automatically. Grant table access explicitly; row level security policies
-- (see the init migration) still decide which rows each user can see or change.

grant usage on schema public to anon, authenticated;

grant select on public.seasons, public.products, public.product_variants to anon, authenticated;

grant select, insert, update, delete on
  public.profiles,
  public.seasons,
  public.products,
  public.product_variants,
  public.addresses,
  public.orders,
  public.order_items
to authenticated;

grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.product_is_live(public.products) to anon, authenticated;
grant execute on function public.shipping_fee(int) to anon, authenticated;
