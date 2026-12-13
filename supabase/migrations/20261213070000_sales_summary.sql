-- Numbers for the admin sales dashboard. Revenue counts orders that were paid
-- and not cancelled or refunded, by the day they were paid (India time).

create function public.sales_summary(p_days int default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_from date := (now() at time zone 'Asia/Kolkata')::date - (greatest(1, least(p_days, 365)) - 1);
  v_result jsonb;
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;

  with sold as (
    select o.*, (o.paid_at at time zone 'Asia/Kolkata')::date as day
      from public.orders o
     where o.paid_at is not null
       and o.status in ('paid', 'packed', 'shipped', 'delivered')
       and (o.paid_at at time zone 'Asia/Kolkata')::date >= v_from
  ),
  items as (
    select i.*, p.season_id, p.category_id
      from public.order_items i
      join sold s on s.id = i.order_id
      left join public.products p on p.id = i.product_id
  )
  select jsonb_build_object(
    'from', v_from,
    'totals', (
      select jsonb_build_object(
        'revenue_paise', coalesce(sum(total_paise), 0),
        'orders', count(*),
        'discount_paise', coalesce(sum(discount_paise), 0),
        'items', (select coalesce(sum(quantity), 0) from items)
      ) from sold
    ),
    'daily', (
      select jsonb_agg(jsonb_build_object('day', d.day, 'revenue_paise', coalesce(x.revenue, 0), 'orders', coalesce(x.n, 0)) order by d.day)
        from generate_series(v_from, (now() at time zone 'Asia/Kolkata')::date, interval '1 day') as d(day)
        left join (select day, sum(total_paise) as revenue, count(*) as n from sold group by day) x on x.day = d.day::date
    ),
    'by_category', (
      select coalesce(jsonb_agg(jsonb_build_object('name', coalesce(c.name, 'No category'), 'revenue_paise', t.revenue) order by t.revenue desc), '[]')
        from (select category_id, sum(line_total_paise) as revenue from items group by category_id) t
        left join public.categories c on c.id = t.category_id
    ),
    'by_season', (
      select coalesce(jsonb_agg(jsonb_build_object('name', coalesce(se.name, 'No season'), 'revenue_paise', t.revenue) order by t.revenue desc), '[]')
        from (select season_id, sum(line_total_paise) as revenue from items group by season_id) t
        left join public.seasons se on se.id = t.season_id
    ),
    'top_products', (
      select coalesce(jsonb_agg(t order by t.revenue_paise desc), '[]')
        from (
          select product_name as name, sum(quantity) as quantity, sum(line_total_paise) as revenue_paise
            from items group by product_name order by sum(line_total_paise) desc limit 5
        ) t
    )
  ) into v_result;
  return v_result;
end;
$$;
revoke execute on function public.sales_summary(int) from public, anon;
grant execute on function public.sales_summary(int) to authenticated;
