-- Bulk product upload. The app parses the CSV and sends rows as JSON; this
-- applies them in one transaction, so a bad row changes nothing.
--
-- Each row is one option (variant):
--   * a row whose sku already exists updates that option's stock, price and
--     alert level (a restock sheet);
--   * otherwise the option is added to the product with the same name (one
--     made earlier in this file, or already in the store), or to a new product
--     built from the row.
-- New products start unpublished unless the row says published = yes.
create function public.admin_import_products(p_rows jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r jsonb;
  n int := 0;
  v_name text;
  v_sku text;
  v_product uuid;
  v_season uuid;
  v_category uuid;
  v_variant uuid;
  v_price int;
  v_mrp int;
  v_option_price int;
  v_stock int;
  v_threshold int;
  v_order int;
  created_products int := 0;
  created_options int := 0;
  updated_options int := 0;
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 then
    raise exception 'No rows to import';
  end if;
  if jsonb_array_length(p_rows) > 2000 then
    raise exception 'Too many rows: split the file into parts of 2000 or fewer';
  end if;

  for r in select * from jsonb_array_elements(p_rows) loop
    n := n + 1;
    begin
      v_name := nullif(btrim(r ->> 'name'), '');
      v_sku := nullif(btrim(r ->> 'sku'), '');
      v_price := case when r ? 'price' and r ->> 'price' is not null then round((r ->> 'price')::numeric * 100) end;
      v_mrp := case when r ? 'mrp' and r ->> 'mrp' is not null then round((r ->> 'mrp')::numeric * 100) end;
      v_option_price := case when r ->> 'option_price' is not null then round((r ->> 'option_price')::numeric * 100) end;
      v_stock := (r ->> 'stock')::int;
      v_threshold := (r ->> 'low_stock_alert')::int;

      -- Existing SKU: update the option.
      if v_sku is not null then
        select id into v_variant from public.product_variants where sku = v_sku;
        if found then
          update public.product_variants
             set stock = coalesce(v_stock, stock),
                 price_paise = coalesce(v_option_price, price_paise),
                 low_stock_threshold = coalesce(v_threshold, low_stock_threshold)
           where id = v_variant;
          updated_options := updated_options + 1;
          continue;
        end if;
      end if;

      if v_name is null then
        raise exception 'name is required';
      end if;

      select id into v_product from public.products where lower(name) = lower(v_name) order by created_at limit 1;
      if not found then
        if v_price is null then
          raise exception 'price is required for a new product';
        end if;
        v_season := null;
        if nullif(btrim(r ->> 'season'), '') is not null then
          select id into v_season from public.seasons
           where slug = lower(btrim(r ->> 'season')) or lower(name) = lower(btrim(r ->> 'season'))
           limit 1;
          if not found then
            raise exception 'season "%" not found', r ->> 'season';
          end if;
        end if;
        v_category := null;
        if nullif(btrim(r ->> 'category'), '') is not null then
          select id into v_category from public.categories
           where slug = lower(btrim(r ->> 'category')) or lower(name) = lower(btrim(r ->> 'category'))
           limit 1;
          if not found then
            raise exception 'category "%" not found', r ->> 'category';
          end if;
        end if;
        insert into public.products
          (name, description, price_paise, mrp_paise, gst_rate, hsn_code, season_id, category_id, image_urls, is_published)
        values (
          v_name,
          nullif(btrim(r ->> 'description'), ''),
          v_price,
          v_mrp,
          coalesce((r ->> 'gst_rate')::numeric, 18),
          nullif(btrim(r ->> 'hsn'), ''),
          v_season,
          v_category,
          coalesce(array(select jsonb_array_elements_text(r -> 'images')), '{}'),
          coalesce((r ->> 'published')::boolean, false)
        )
        returning id into v_product;
        created_products := created_products + 1;
      end if;

      select coalesce(max(sort_order) + 1, 0) into v_order from public.product_variants where product_id = v_product;
      insert into public.product_variants (product_id, name, sku, price_paise, stock, low_stock_threshold, sort_order)
      values (
        v_product,
        coalesce(nullif(btrim(r ->> 'option'), ''), 'Standard'),
        v_sku,
        v_option_price,
        coalesce(v_stock, 0),
        coalesce(v_threshold, 5),
        v_order
      );
      created_options := created_options + 1;
    exception when others then
      raise exception 'Row %: %', coalesce((r ->> 'line')::int, n), sqlerrm;
    end;
  end loop;

  return jsonb_build_object(
    'created_products', created_products,
    'created_options', created_options,
    'updated_options', updated_options
  );
end;
$$;
revoke execute on function public.admin_import_products(jsonb) from public, anon;
grant execute on function public.admin_import_products(jsonb) to authenticated;
