-- The Edge Functions use the service_role key. Newer Supabase projects don't
-- grant it table access automatically, so create-order failed with
-- "permission denied for table orders". service_role bypasses row level
-- security by design and is only ever used server-side.

grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Cover tables added by future migrations too.
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to service_role;
