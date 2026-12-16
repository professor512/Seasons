# Architecture

## The big picture

```
                ┌──────────────────────────── Supabase Cloud ───────────────────────────┐
                │                                                                       │
  ┌────────┐    │  ┌──────────┐   REST (PostgREST)   ┌─────────────────────────────────┐  │
  │  App   │────┼─▶│  Auth    │                      │ Postgres                        │  │
  │ (Expo) │────┼──────────────────────────────────▶ │  tables + row level security    │  │
  │        │    │                                    │  database functions (RPC)       │  │
  │        │────┼─▶ Storage (product-images bucket)  │  triggers ──▶ pg_net ──┐        │  │
  │        │    │                                    │  pg_cron jobs          │        │  │
  │        │────┼─▶ Edge Functions ◀───────────────────────────────────────────┘        │  │
  └────────┘    │   create-order, verify-payment,    └─────────────────────────────────┘  │
      ▲         │   razorpay-webhook, resolve-order-request,                              │
      │         │   notify-order, notify-restock, notify-season, notify-low-stock         │
      │         └──────────┬──────────────────┬──────────────────┬─────────────────────────┘
      │                    ▼                  ▼                  ▼
      │              Razorpay API      Expo push service     Gmail SMTP
      │                    │                  │                  │
      └── Razorpay sheet ──┘                  └─▶ phone          └─▶ customer inbox
```

The app talks to Supabase in four ways:

1. **Direct table reads and writes** through the Supabase client (`src/lib/supabase.ts`). Row level security decides what each user may touch. A shopper can read live products and their own orders; an admin can change products.
2. **Database functions (RPC)** for anything that must be done in one transaction or must check rules the app can't be trusted with. Examples: `request_order_change`, `check_pincode`, `admin_customers`, `admin_import_products`, `sales_summary`.
3. **Edge Functions** for anything that needs a secret key or an outside service: Razorpay, refunds, email and push.
4. **Storage** for product photos (public read, admin write).

## Security model

These rules hold everywhere. Keep them when adding features.

- **The app is never trusted with money.** Prices, shipping, coupon discounts and totals are worked out in the database by `place_order()`. The app shows estimates, but the server decides.
- **Secrets never ship in the app.** The app only has the Supabase URL and the public (anon) key. Razorpay secrets, the Gmail password and the notify secret live in Supabase secrets and Vault.
- **Row level security is on for every table.** Each table has explicit `grant` statements and policies. A missing grant shows up as `permission denied for table …`; see [Troubleshooting](troubleshooting.md).
- **Admin rights come from the database**, from `profiles.is_admin` via `public.is_admin()`. The admin screens also check it, but that only hides screens; the real protection is RLS and the checks inside functions.
- **Privileged functions are `security definer` with `search_path = ''`**, check `is_admin()` or the caller's ownership themselves, and are granted only to the roles that need them.
- **Edge Functions called by the database** (the `notify-*` functions) don't use a user login. They require the `x-notify-secret` header, which must match the `NOTIFY_SECRET` secret.

## How a purchase flows

```
App ──(cart, address, coupon)──▶ create-order (Edge Function, user must be signed in)
                                   │ place_order(): re-prices from the DB, checks each item is
                                   │ live and in stock, checks the PIN is serviceable, applies the
                                   │ coupon, reserves stock, creates a pending_payment order
                                   └─▶ Razorpay Orders API
App ◀──(Razorpay order id)─────────┘
App ──▶ Razorpay Checkout sheet (UPI, card, netbanking, wallet)
App ──(payment signature)──▶ verify-payment ──▶ mark_order_paid()
Razorpay ──(webhook)───────▶ razorpay-webhook ──▶ mark_order_paid()     (same result, idempotent)
pg_cron every 5 min ──▶ expire_pending_orders(): unpaid after 30 min → cancelled, stock released
```

Payment is confirmed twice on purpose. If the customer closes the app halfway, the webhook still marks the order paid. Details are in [Payments](payments.md).

## How notifications flow

Nothing in the app sends notifications directly. The database notices a change and asks an Edge Function to send them:

```
orders.status changes
  └─ trigger orders_log_status ──▶ inserts a row in order_events
        └─ trigger order_events_notify ──▶ pg_net HTTP call ──▶ notify-order
              ├─ push to the customer's devices (Expo push service)
              └─ when status = paid: email with invoice PDF (Gmail)

product_variants.stock goes 0 → above 0   ──▶ notify-restock    ──▶ push to people waiting
product_variants.stock drops to its alert ──▶ notify-low-stock  ──▶ push to admins + email to seller
pg_cron every 10 min, season has started  ──▶ notify-season     ──▶ push to people who tapped Remind me
```

The trigger reads two Vault secrets, `project_url` and `notify_secret`, to know where to call and how to prove it is the database calling. If they are missing, the trigger quietly does nothing, so the shop still works. Details are in [Notifications](notifications.md).

## Scheduled jobs (pg_cron)

| Job | Schedule | What it does |
| --- | --- | --- |
| `expire-pending-orders` | every 5 minutes | Cancels orders unpaid for 30 minutes and releases their stock |
| `season-reminders` | every 10 minutes | For each season that has just started, sends the "is live" push once |

## The app's own structure

- **Screens** are files in `src/app` (Expo Router). `(tabs)` holds Home, Search, Cart and Account; `admin/` holds the dashboard.
- **Shared state** lives in three providers: `auth` (session and profile), `cart` (saved on the device, one cart per user) and `wishlist`.
- **Data loading** uses the small `useAsync(key, load)` hook. When the key changes, it loads again.
- **Platform differences** are handled with `.web.ts` files. For example, `payments.web.ts` explains that checkout is mobile-only.

See [Project structure](project-structure.md) for the full map.
