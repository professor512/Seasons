-- Ratings and reviews (verified buyers only) and product questions.

create table public.product_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  rating int not null check (rating between 1 and 5),
  body text check (body is null or length(body) <= 1000),
  author_name text not null default 'Verified buyer',
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, user_id)
);
create index product_reviews_product_idx on public.product_reviews (product_id, created_at desc);

alter table public.products
  add column rating_avg numeric(2, 1),
  add column rating_count int not null default 0;

-- Did this user receive this product? Reviews are limited to them.
create function public.has_received_product(p_product_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.order_items i
      join public.orders o on o.id = i.order_id
     where i.product_id = p_product_id and o.user_id = auth.uid() and o.status = 'delivered'
  );
$$;
grant execute on function public.has_received_product(uuid) to authenticated;

-- Public name: the first word of the profile name, else "Verified buyer".
-- Set by the database so nobody can post under someone else's name.
create function public.set_author_name()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.user_id := auth.uid();
    select coalesce(nullif(split_part(trim(full_name), ' ', 1), ''), new.author_name)
      into new.author_name from public.profiles where id = auth.uid();
    new.author_name := coalesce(new.author_name, 'Verified buyer');
  else
    new.author_name := old.author_name;
    new.user_id := old.user_id;
    new.product_id := old.product_id;
  end if;
  return new;
end;
$$;

create trigger product_reviews_author before insert or update on public.product_reviews
  for each row execute function public.set_author_name();

create function public.touch_review()
returns trigger language plpgsql as $$
begin
  if new.rating is distinct from old.rating or new.body is distinct from old.body then
    new.updated_at := now();
  end if;
  return new;
end;
$$;
create trigger product_reviews_touch before update on public.product_reviews
  for each row execute function public.touch_review();

-- Keep products.rating_avg / rating_count in step with visible reviews.
create function public.refresh_product_rating()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product uuid := coalesce(new.product_id, old.product_id);
begin
  update public.products p
     set rating_avg = s.avg, rating_count = s.n
    from (
      select round(avg(rating)::numeric, 1) as avg, count(*)::int as n
        from public.product_reviews where product_id = v_product and not is_hidden
    ) s
   where p.id = v_product;
  return null;
end;
$$;
create trigger product_reviews_rating after insert or update or delete on public.product_reviews
  for each row execute function public.refresh_product_rating();

alter table public.product_reviews enable row level security;
create policy "visible reviews" on public.product_reviews
  for select using (not is_hidden or user_id = auth.uid() or public.is_admin());
create policy "buyers write reviews" on public.product_reviews
  for insert with check (user_id = auth.uid() and public.has_received_product(product_id));
create policy "edit own review" on public.product_reviews
  for update using (user_id = auth.uid()) with check (user_id = auth.uid() and not is_hidden);
create policy "delete own review" on public.product_reviews
  for delete using (user_id = auth.uid());
create policy "admin moderates reviews" on public.product_reviews
  for update using (public.is_admin()) with check (public.is_admin());

grant select on public.product_reviews to anon, authenticated;
grant insert, update, delete on public.product_reviews to authenticated;
grant all on public.product_reviews to service_role;

-- Questions: anyone signed in can ask; only answered ones are public.
create table public.product_questions (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  question text not null check (length(question) between 5 and 500),
  answer text check (answer is null or length(answer) <= 1000),
  author_name text not null default 'Customer',
  is_hidden boolean not null default false,
  answered_at timestamptz,
  created_at timestamptz not null default now()
);
create index product_questions_product_idx on public.product_questions (product_id, created_at desc);
create index product_questions_open_idx on public.product_questions (created_at) where answer is null;

create function public.question_defaults()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.user_id := auth.uid();
    new.answer := null;
    new.answered_at := null;
    select coalesce(nullif(split_part(trim(full_name), ' ', 1), ''), 'Customer')
      into new.author_name from public.profiles where id = auth.uid();
    new.author_name := coalesce(new.author_name, 'Customer');
  elsif new.answer is distinct from old.answer then
    new.answered_at := case when new.answer is null then null else now() end;
  end if;
  return new;
end;
$$;
create trigger product_questions_defaults before insert or update on public.product_questions
  for each row execute function public.question_defaults();

alter table public.product_questions enable row level security;
create policy "answered questions" on public.product_questions
  for select using ((answer is not null and not is_hidden) or user_id = auth.uid() or public.is_admin());
create policy "ask questions" on public.product_questions
  for insert with check (user_id = auth.uid());
create policy "admin answers questions" on public.product_questions
  for update using (public.is_admin()) with check (public.is_admin());
create policy "admin deletes questions" on public.product_questions
  for delete using (public.is_admin());

grant select on public.product_questions to anon, authenticated;
grant insert, update, delete on public.product_questions to authenticated;
grant all on public.product_questions to service_role;
