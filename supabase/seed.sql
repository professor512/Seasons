-- Sample data for local development (`supabase db reset` runs this).
-- Dates are relative to now() so there is always a live, an upcoming and an ended season.

insert into public.seasons (id, slug, name, tagline, accent_color, starts_at, ends_at, sort_order, is_published) values
  ('11111111-1111-4111-8111-111111111111', 'winter-festive', 'Winter Festive', 'Christmas and New Year essentials', '#B91C1C', now() - interval '10 days', now() + interval '25 days', 1, true),
  ('22222222-2222-4222-8222-222222222222', 'sankranti', 'Makar Sankranti', 'Kites, manja and til-gud', '#D97706', now() + interval '20 days', now() + interval '40 days', 2, true),
  ('33333333-3333-4333-8333-333333333333', 'holi', 'Holi', 'Herbal colours and pichkaris', '#DB2777', now() + interval '80 days', now() + interval '100 days', 3, true),
  ('44444444-4444-4444-8444-444444444444', 'diwali', 'Diwali', 'Diyas, lights and gift hampers', '#EA580C', now() - interval '60 days', now() - interval '30 days', 4, true);

insert into public.products (id, season_id, name, description, price_paise, mrp_paise, gst_rate, is_published) values
  ('a0000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Star String Lights (10 m)', 'Warm white LED star lights for balconies and trees.', 49900, 79900, 18, true),
  ('a0000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'Plum Cake Gift Box', 'Rich fruit cake, 500 g, in a reusable tin.', 69900, null, 5, true),
  ('a0000000-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'Woollen Mufflers', 'Hand-knitted, in three colours.', 59900, 89900, 12, true),
  ('a0000000-0000-4000-8000-000000000004', '22222222-2222-4222-8222-222222222222', 'Patang Kite Pack (10)', 'Paper kites in assorted colours.', 29900, null, 12, true),
  ('a0000000-0000-4000-8000-000000000005', '44444444-4444-4444-8444-444444444444', 'Clay Diya Set (12)', 'Hand-painted diyas.', 34900, null, 12, true);

insert into public.product_variants (product_id, name, sku, price_paise, stock, sort_order) values
  ('a0000000-0000-4000-8000-000000000001', 'Warm white', 'XL-STAR-WW', null, 40, 1),
  ('a0000000-0000-4000-8000-000000000001', 'Multicolour', 'XL-STAR-MC', null, 25, 2),
  ('a0000000-0000-4000-8000-000000000002', '500 g', 'CAKE-500', null, 30, 1),
  ('a0000000-0000-4000-8000-000000000002', '1 kg', 'CAKE-1000', 119900, 15, 2),
  ('a0000000-0000-4000-8000-000000000003', 'Maroon', 'MUF-MRN', null, 10, 1),
  ('a0000000-0000-4000-8000-000000000003', 'Navy', 'MUF-NVY', null, 0, 2),
  ('a0000000-0000-4000-8000-000000000004', 'Standard', 'KITE-10', null, 200, 1),
  ('a0000000-0000-4000-8000-000000000005', 'Standard', 'DIYA-12', null, 50, 1);

-- Put the sample products into categories (categories come from the migration).
update public.products p set category_id = c.id
from public.categories c
where (p.name, c.slug) in (
  ('Star String Lights (10 m)', 'decor-lights'),
  ('Plum Cake Gift Box', 'food-sweets'),
  ('Woollen Mufflers', 'clothing'),
  ('Patang Kite Pack (10)', 'toys-games'),
  ('Clay Diya Set (12)', 'puja')
);
