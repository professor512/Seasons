-- GST invoices: a sequential number per financial year (April to March),
-- given when the order is paid, and a marker so the email goes out once.

alter table public.orders
  add column invoice_number text unique,
  add column invoice_emailed_at timestamptz;

create table public.invoice_counters (
  financial_year text primary key, -- e.g. '2026-27'
  last_number int not null default 0
);
alter table public.invoice_counters enable row level security;
grant all on public.invoice_counters to service_role;

-- Idempotent: returns the existing number if the order already has one.
create function public.assign_invoice_number(p_order_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_day date;
  v_fy text;
  v_n int;
  v_number text;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'order % not found', p_order_id;
  end if;
  if v_order.invoice_number is not null then
    return v_order.invoice_number;
  end if;
  if v_order.paid_at is null then
    raise exception 'order % is not paid', p_order_id;
  end if;

  v_day := (v_order.paid_at at time zone 'Asia/Kolkata')::date;
  v_fy := case when extract(month from v_day) >= 4
    then to_char(v_day, 'YYYY') || '-' || to_char(v_day + interval '1 year', 'YY')
    else to_char(v_day - interval '1 year', 'YYYY') || '-' || to_char(v_day, 'YY')
  end;

  insert into public.invoice_counters (financial_year, last_number) values (v_fy, 1)
  on conflict (financial_year) do update set last_number = public.invoice_counters.last_number + 1
  returning last_number into v_n;

  v_number := 'SEA/' || v_fy || '/' || lpad(v_n::text, 5, '0');
  update public.orders set invoice_number = v_number where id = p_order_id;
  return v_number;
end;
$$;
revoke execute on function public.assign_invoice_number(uuid) from public, anon, authenticated;
grant execute on function public.assign_invoice_number(uuid) to service_role;
