# Seasons

A mobile shop for seasonal goods, for Android and iOS, built with Expo (React Native), Supabase and Razorpay. Prices are in INR and include GST.

## What's included

| Area | What it does |
| --- | --- |
| **Home** | Shows the seasons that are on now, plus "coming soon" teasers with countdowns. |
| **Season page** | Lists only the products that are live right now. The database hides items outside their season window. |
| **Product page** | Lets customers pick options (size, colour and so on), shows a low-stock warning, and adds items to the cart. |
| **Cart** | Saved on the device, with a free-shipping threshold (₹999). |
| **Checkout** | Takes an Indian address (PIN code and mobile number are checked), then opens Razorpay Checkout for UPI, cards, netbanking and wallets. |
| **Orders** | Order history and order details. |
| **Sign in** | Uses a 6-digit code sent by email, with no password. |
| **Store admin** | Visible to admins only. Manage seasons (dates and publishing), products and stock, and orders (paid → packed → shipped → delivered). It also runs in a browser. |

## How checkout works

```
App ──(cart, address)──▶ Edge Function create-order
                           │  place_order(): re-prices from the DB, checks the
                           │  season window and stock, reserves stock
                           └─▶ Razorpay Orders API
App ◀──(razorpay order id)─┘
App ──▶ Razorpay Checkout (native sheet)
App ──(signature)──▶ Edge Function verify-payment ──▶ mark_order_paid()
Razorpay ──(webhook)──▶ Edge Function razorpay-webhook ──▶ mark_order_paid()
pg_cron, every 5 min ──▶ expire_pending_orders(): unpaid after 30 min → cancelled, stock released
```

- **The app never decides prices.** The server reads them from the database.
- **The Razorpay key secret stays on the server**, in Supabase secrets, and never ships in the app.
- **Payments are confirmed twice.** Both the app's verify call and the webhook mark an order paid, and marking is idempotent. That way an order is still confirmed if the user closes the app mid-payment.

## Project layout

```
src/app/            Screens (Expo Router). (tabs)/ = Home, Search, Cart, Account
src/app/admin/      Store admin screens
src/lib/            Supabase client, queries, Razorpay checkout, formatting
src/providers/      Auth and cart state
supabase/migrations Database schema, row level security, checkout functions
supabase/functions  Edge Functions: create-order, verify-payment, razorpay-webhook
supabase/seed.sql   Sample seasons and products for local development
```

## Setup

### 1. Supabase

1. Create a project at [supabase.com](https://supabase.com) and pick the region closest to your customers.
2. Install the CLI and link the project:
   ```sh
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   ```
3. Apply the schema:
   ```sh
   npx supabase db push
   ```
   Optionally, load the sample data by running `supabase/seed.sql` in the SQL editor.
4. Make yourself an admin. Sign in once in the app, then run this in the SQL editor:
   ```sql
   update profiles set is_admin = true where id = (select id from auth.users where email = 'you@example.com');
   ```
5. Turn on email codes: go to **Authentication > Email templates > Magic link** and make sure the template includes `{{ .Token }}`, so customers receive a 6-digit code.

### 2. Razorpay

1. In the Razorpay Dashboard, create API keys in **Test mode** first.
2. Store them as Supabase secrets:
   ```sh
   npx supabase secrets set RAZORPAY_KEY_ID=rzp_test_xxx RAZORPAY_KEY_SECRET=xxx RAZORPAY_WEBHOOK_SECRET=choose-a-long-random-string
   ```
3. Deploy the functions:
   ```sh
   npx supabase functions deploy create-order
   npx supabase functions deploy verify-payment
   npx supabase functions deploy razorpay-webhook --no-verify-jwt
   ```
4. In the Razorpay Dashboard, go to **Settings > Webhooks** and add:
   - **URL:** `https://<project-ref>.supabase.co/functions/v1/razorpay-webhook`
   - **Secret:** the same `RAZORPAY_WEBHOOK_SECRET` you set above
   - **Events:** `payment.captured` and `order.paid`

### 3. App

```sh
cp .env.example .env      # fill in your Supabase URL and anon/publishable key
npm install
```

Razorpay uses native code, so the app runs in a **development build**, not Expo Go:

```sh
npx expo run:android      # needs Android Studio
npx expo run:ios          # needs Xcode on a Mac
# or build in the cloud with EAS, no local Xcode or Android Studio needed:
npx eas-cli@latest build --profile development --platform android
```

The admin dashboard also runs in a browser with `npm run web`. Checkout is mobile-only.

Before releasing, change `ios.bundleIdentifier` and `android.package` in `app.json` from `com.example.seasons` to your own identifiers.

## Checks

```sh
npm run typecheck
npm run lint
```
