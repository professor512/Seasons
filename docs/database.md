# Database

Everything lives in the Supabase Postgres database, in the `public` schema. The schema is built only by the migration files in `supabase/migrations`, applied in filename order.

## Tables

| Table | What it holds | Who can access it |
| --- | --- | --- |
| `profiles` | One row per user: name, phone, `is_admin`. Created by a trigger on sign-up | Own row; admins all |
| `addresses` | Saved delivery addresses | Own rows |
| `seasons` | Collections with `starts_at`, `ends_at`, accent colour, publish flag, `reminders_sent_at` | Everyone reads published; admins write |
| `categories` | Shop-by-type groups with icon and colour | Everyone reads published; admins write |
| `products` | Name, description, price, MRP, GST rate, HSN, photos, season, category, availability window, publish flag, `rating_avg`, `rating_count` | Everyone reads live products; admins all |
| `product_variants` | Options of a product: name, SKU, own price, `stock`, `low_stock_threshold` | Same as products |
| `orders` | Status, totals (subtotal, shipping, discount, total), address snapshot, coupon, Razorpay ids, courier and tracking, invoice number | Own orders; admins all |
| `order_items` | Line items with the name, option, price and quantity at the time of purchase | With the order |
| `order_events` | History of every status change (drives notifications and the timeline) | With the order |
| `order_requests` | Cancel and return requests, with reason, status, refund amount and admin note | Own; admins all |
| `coupons` | Discount codes and their rules | Admins only |
| `invoice_counters` | Next invoice number per financial year | Server only |
| `wishlist_items` | Saved products per user | Own rows |
| `stock_alerts` | "Notify me" requests per option | Own rows |
| `season_reminders` | "Remind me" requests per season | Own rows |
| `push_tokens` | Expo push tokens per device | Server; registered through a function |
| `product_reviews` | Rating, text and author per product and user | Everyone reads visible ones; delivered buyers write their own; admins hide |
| `product_questions` | Question and answer | Everyone reads answered; signed-in users ask; admins answer |
| `delivery_zones` | PIN prefix, label, days, serviceable flag | Everyone reads; admins write |

Storage bucket **`product-images`**: public read; only admins can upload, replace or delete.

## Order statuses

```
pending_payment ──paid──▶ paid ──▶ packed ──▶ shipped ──▶ delivered
       │                   │         │                       │
       │ 30 min unpaid     └─cancel request approved─┐       └─return approved (within 7 days)
       ▼                                             ▼                 ▼
   cancelled                                refunded / cancelled    refunded
needs_review: payment arrived after the order had expired (stock was released)
```

## Important functions

Called from the app with `supabase.rpc(...)` or by Edge Functions. All are `security definer` with checks inside.

| Function | Called by | What it does |
| --- | --- | --- |
| `place_order(user, items, address, coupon)` | create-order | Re-prices from the database, checks live and stock, applies the coupon, reserves stock, creates the order |
| `mark_order_paid(rzp_order_id, payment_id)` | verify-payment, webhook | Marks paid once (idempotent); a late payment on an expired order goes to `needs_review` |
| `expire_pending_orders()` | pg_cron, every 5 min | Cancels orders unpaid for 30 minutes and releases stock |
| `release_order_stock(order)` | the two above, refunds | Puts an order's quantities back |
| `cancel_order(order)` | create-order | Cancels an unpaid order and releases its stock (used when creating the Razorpay order fails) |
| `shipping_fee(subtotal)` | `place_order` | Free from ₹999, otherwise ₹79 |
| `preview_coupon(code, subtotal)` / `coupon_discount` | app at checkout / `place_order` | Checks a coupon and works out the discount |
| `product_is_live(product)` | policies, queries | The single definition of "can be bought now" |
| `check_pincode(pin)` | app | Longest matching delivery zone: serviceable, label, days |
| `request_order_change(order, kind, reason)` | customer | Cancel (Paid or Packed) or return (within `return_window_days()` = 7 days of delivery) |
| `finish_order_request(...)` | resolve-order-request | Records the refund, sets the status, optionally restocks |
| `has_received_product(product)` | review policy | True if the user has a delivered order containing it |
| `register_push_token` / `unregister_push_token` | app | Saves or forgets this device's push token |
| `sales_summary(days)` | admin | Revenue totals, per day, by category, by season, top products (India time) |
| `low_stock_variants()` | admin | Options at or below their alert level |
| `admin_customers(search)` | admin | Customers with orders, spend, last order, city |
| `admin_import_products(rows)` | admin | Bulk CSV import in one transaction |
| `assign_invoice_number` | trigger | `SEA/2026-27/00001` style numbers, restarting each April |
| `is_admin()` | everything | Is the current user an admin? |

## Triggers

| Trigger | On | Does |
| --- | --- | --- |
| `orders_log_status` | orders insert or status change | Adds a row to `order_events` |
| `order_events_notify` | order_events insert | Calls `notify-order` (push and email) |
| `orders_check_pincode` | orders insert | Refuses orders to non-serviceable PINs |
| `product_variants_restock` | stock 0 → more than 0 | Calls `notify-restock` if anyone is waiting |
| `product_variants_low_stock` | stock drops to its alert level | Calls `notify-low-stock` |
| `product_reviews_rating` | reviews change | Updates `products.rating_avg` and `rating_count` |
| `product_reviews_author` | reviews insert | Sets the author's display name (can't be faked) |
| `product_questions_defaults` | questions insert or update | Stops customers from answering their own questions |
| `orders_touch`, `products_touch`, `product_reviews_touch` | updates | Keep `updated_at` current |

Triggers that call Edge Functions use **pg_net** (asynchronous, sent after the transaction commits) and read the `project_url` and `notify_secret` Vault secrets. Without those secrets they do nothing.

## Migrations

| File | Adds |
| --- | --- |
| `20261211000000_init.sql` | Core schema: profiles, seasons, products, variants, addresses, orders, checkout functions, RLS, storage bucket, expiry job |
| `20261212000000_api_grants.sql`, `…010000_service_role_grants.sql` | Explicit grants for the API roles |
| `20261213000000_categories.sql` | Categories with default rows |
| `20261213010000_order_tracking.sql` | Courier and tracking, order events |
| `20261213020000_push_notifications.sql` | Push tokens and the notify trigger |
| `20261213030000_invoices.sql` | Invoice numbers |
| `20261213040000_wishlist_stock_alerts.sql` | Wishlist and back-in-stock alerts |
| `20261213050000_coupons.sql` | Coupons, and the coupon parameter on `place_order` |
| `20261213060000_season_reminders.sql` | Remind me and the reminder job |
| `20261213070000_sales_summary.sql` | Sales report |
| `20261214000000_order_requests.sql` | Cancel and return requests |
| `20261214010000_reviews_questions.sql` | Reviews and questions |
| `20261214020000_delivery_zones.sql` | Delivery zones and PIN checks |
| `20261214030000_admin_tools.sql` | Low-stock alerts and the customer list |
| `20261214040000_product_import.sql` | Bulk CSV import |

### Adding a migration

1. Create `supabase/migrations/<YYYYMMDDHHMMSS>_<what>.sql`, with a timestamp later than the last file.
2. For each new table: `enable row level security`, add policies, and add explicit `grant`s to `anon` / `authenticated` (only what is needed) and `all` to `service_role`.
3. For functions: `security definer`, `set search_path = ''`, fully qualified names (`public.orders`), `revoke execute ... from public, anon` and then grant only to the roles that need it.
4. Apply it with `npx supabase db push --remote`.
5. Never edit a migration that has already been pushed. Write a new one instead.

## Useful SQL

```sql
-- Make someone an admin
update profiles set is_admin = true where id = (select id from auth.users where email = 'x@example.com');

-- Is the notification setup complete? (should return 2 rows)
select name from vault.decrypted_secrets where name in ('project_url', 'notify_secret');

-- Recent calls from triggers to Edge Functions and their responses
select id, status_code, content, created from net._http_response order by created desc limit 20;

-- Scheduled jobs and their last runs
select jobname, schedule from cron.job;
select jobid, status, return_message, start_time from cron.job_run_details order by start_time desc limit 20;
```
