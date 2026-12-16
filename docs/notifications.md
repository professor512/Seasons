# Notifications

The shop sends two kinds of messages: **push notifications** to phones, and **email** (the order confirmation with its invoice, and low-stock alerts to the seller). The app never sends them itself. The database notices a change and asks an Edge Function to send them.

## What gets sent

| When | Who gets it | Push | Email | Sent by |
| --- | --- | --- | --- | --- |
| Order paid | Customer | "Order confirmed" | Confirmation with invoice PDF | `notify-order` |
| Packed, shipped, delivered | Customer | Yes (shipped names the courier) | – | `notify-order` |
| Cancelled, refunded | Customer | Yes | – | `notify-order` |
| Request rejected | Customer | Yes, with the admin's note | – | `resolve-order-request` |
| Sold-out option back in stock | Customers who tapped Notify me | "Back in stock" (once) | – | `notify-restock` |
| Season starts | Customers who tapped Remind me | "<Season> is live!" (once) | – | `notify-season` |
| Option drops to its alert level | All admins; the seller's email | "Running low" or "Sold out" | To `SELLER_EMAIL` | `notify-low-stock` |

Tapping a push opens the right screen: the order, the product, the season, or the admin Low stock list (`src/components/push-registration.tsx`).

## How it works

```
database change ──▶ trigger ──▶ pg_net.http_post( project_url + '/functions/v1/notify-…',
                                                  header x-notify-secret = notify_secret )
                                    │
                                    ▼
                         Edge Function checks the header against NOTIFY_SECRET
                                    │
                    ┌───────────────┴────────────────┐
                    ▼                                ▼
         Expo push service                      Gmail (SMTPS, port 465)
   (Firebase on Android, APNs on iOS)
```

- **Vault secrets** `project_url` and `notify_secret` tell the trigger where to call and how to prove itself. **`NOTIFY_SECRET`** (a Supabase secret) must have the same value.
- If the Vault secrets are missing, triggers skip sending and the shop works as normal. This is handy on a fresh local database.
- pg_net sends after the transaction commits, so a slow push never slows down an order.
- Push code is in `supabase/functions/_shared/push.ts`. It sends in batches of 100 and deletes tokens for apps that were uninstalled.

## Push notifications

- The app registers the phone's **Expo push token** with `register_push_token()` (`src/lib/notifications.ts`). Permission is asked at helpful moments: after the first successful payment, when tapping Notify me, or from Account → Order notifications. It is never asked on first launch.
- Android needs Firebase (`google-services.json` in the project, plus the FCM V1 service account key uploaded to EAS). iOS needs an Apple push key, which EAS sets up during an iOS build.
- Optional: set `EXPO_ACCESS_TOKEN` as a Supabase secret if you turn on "enhanced push security" in your Expo account.
- **Push only works in a dev or store build on a real device**, not in Expo Go or the web.

## Email and invoices

- Sent from your Gmail account using an **app password** (Google Account → Security → 2-Step Verification → App passwords). Secrets: `GMAIL_USER` and `GMAIL_APP_PASSWORD` (spaces are fine; they are removed).
- Gmail allows about **500 emails a day**. Move to a transactional email service before that becomes a limit.
- **The invoice PDF** (`_shared/invoice.ts`) uses the seller details from `SELLER_NAME`, `SELLER_ADDRESS`, `SELLER_STATE`, `SELLER_EMAIL` and `SELLER_GSTIN`:
  - **Without `SELLER_GSTIN`** (not GST registered, as now): a plain "Invoice" with no tax breakdown.
  - **With `SELLER_GSTIN`**: a GST tax invoice. CGST + SGST if the customer is in `SELLER_STATE`, otherwise IGST. (HSN codes are stored on products but not printed on the invoice yet.)
  - Numbers look like `SEA/2026-27/00001` and restart every April (Indian financial year).
- Each order is emailed only once (`orders.invoice_emailed_at`). If sending fails, the mark is cleared so it can be retried.

## Checking it works

```sql
-- Both should exist
select name from vault.decrypted_secrets where name in ('project_url', 'notify_secret');

-- What the Edge Functions answered recently (401 = secret mismatch, 404 = function not deployed)
select status_code, content, created from net._http_response order by created desc limit 20;
```

Also look at the function logs: Supabase dashboard → Edge Functions → the function → **Logs**.
