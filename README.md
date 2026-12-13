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
   npx supabase db push --remote
   ```
   Optionally, load the sample data by running `supabase/seed.sql` in the SQL editor.
4. Make yourself an admin. Sign in once in the app, then run this in the SQL editor:
   ```sql
   update profiles set is_admin = true where id = (select id from auth.users where email = 'you@example.com');
   ```
5. Turn on email codes. Supabase only lets you edit email templates after you add your own email sender, so first go to **Authentication > Emails** and click **Set up SMTP**. A Gmail address with an app password (`smtp.gmail.com`, port 465) works for testing. Then open the **Magic Link** template and add `<p>Your code is <strong>{{ .Token }}</strong></p>` in the Source view, so customers receive a code. Add the same line to the **Confirm signup** template, which is what first-time users get. The code length is set under **Authentication > Sign In / Providers > Email > Email OTP Length**, and the app accepts 6 to 8 digits.

### 2. Razorpay

1. In the Razorpay Dashboard, create API keys in **Test mode** first.
2. Create a webhook secret (any long random string), for example with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Then store all three as Supabase secrets:
   ```sh
   npx supabase secrets set --remote RAZORPAY_KEY_ID=rzp_test_xxx RAZORPAY_KEY_SECRET=xxx RAZORPAY_WEBHOOK_SECRET=choose-a-long-random-string
   ```
3. Deploy the functions:
   ```sh
   npx supabase functions deploy create-order --remote
   npx supabase functions deploy verify-payment --remote
   npx supabase functions deploy razorpay-webhook --no-verify-jwt --remote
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

Razorpay uses native code, so the app runs in a **development build**, not Expo Go. You need the Android SDK (via Android Studio) with `ANDROID_HOME` set and `platform-tools` on your `PATH`:

```sh
npx expo run:android      # needs Android Studio
npx expo run:ios          # needs Xcode on a Mac
# or build in the cloud with EAS, no local Xcode or Android Studio needed:
npx eas-cli@latest build --profile development --platform android
```

The admin dashboard also runs in a browser with `npm run web`. Checkout is mobile-only.

Before releasing, change `ios.bundleIdentifier` and `android.package` in `app.json` from `com.example.seasons` to your own identifiers.

### 4. Push notifications (order updates)

Customers get a notification when their order is confirmed, packed, shipped and
delivered. Notifications go through Expo's free push service, which uses Firebase
on Android and Apple's service on iOS.

1. Link the app to a free Expo account (adds `extra.eas.projectId` to `app.json`):
   ```bash
   npx eas-cli login
   npx eas-cli init
   ```
2. Android: in the [Firebase console](https://console.firebase.google.com) create a
   project, add an Android app with package `com.example.seasons`, and download
   `google-services.json` to the project root. Add
   `"googleServicesFile": "./google-services.json"` under `expo.android` in `app.json`.
   Then in Firebase, Project settings → Service accounts → Generate new private key,
   and upload that file with `npx eas-cli credentials` → Android → Google Service
   Account → Push Notifications (FCM V1).
3. Supabase: pick any long random string as the notify secret, then
   ```bash
   npx supabase secrets set NOTIFY_SECRET=<random string>
   npx supabase functions deploy notify-order
   npx supabase functions deploy notify-restock
   npx supabase functions deploy notify-season
   ```
   and in the dashboard SQL editor run once:
   ```sql
   select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
   select vault.create_secret('<same random string>', 'notify_secret');
   ```
4. Rebuild the app (`npx expo run:android`), since this adds a native module.

The app asks for permission right after the first successful order, or from
Account → Order notifications.

### 5. Order confirmation email with GST invoice

When an order is paid, the customer gets an email from your Gmail with a GST
invoice PDF attached (numbered `SEA/2026-27/00001`, restarting each April).
This uses the same trigger as push notifications, so do step 4.3 first (the
notify secret, `notify-order` deploy and the two Vault secrets). Firebase and
EAS are not needed for email.

```bash
npx supabase secrets set GMAIL_USER=you@gmail.com GMAIL_APP_PASSWORD="abcd efgh ijkl mnop"
npx supabase secrets set SELLER_NAME="Seasons" SELLER_STATE="Maharashtra" \
  SELLER_ADDRESS="Shop 4, MG Road
Pune, Maharashtra 411001" SELLER_GSTIN=27ABCDE1234F1Z5 SELLER_EMAIL=you@gmail.com
npx supabase functions deploy notify-order
```

`SELLER_STATE` decides CGST + SGST (same state as the customer) or IGST
(other states). Leave out `SELLER_GSTIN` if you are not GST registered yet: the PDF
is then a plain "Invoice" with no GST shown, and becomes a tax invoice once you set it.
Gmail allows about 500 emails a day. Have your accountant check the invoice
format before going live.

## Checks

```sh
npm run typecheck
npm run lint
```
