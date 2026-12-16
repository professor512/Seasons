# Setup

How to get Seasons running on a new computer, from nothing. If the Supabase project, Razorpay and Firebase are already set up (as they are now), skip to [Run the app](#5-run-the-app).

## 0. What you need

- **Node.js** 20 or newer, and Git.
- **Android Studio** with an Android SDK and an emulator, or an Android phone with USB debugging on. `ANDROID_HOME` must be set, with `platform-tools` on your `PATH`.
- For iOS: a Mac with Xcode. You can also build iOS in the cloud with EAS.
- Accounts: Supabase, Razorpay, Expo, Firebase, and a Gmail account with 2-step verification.

The app **does not run in Expo Go**, because Razorpay, push notifications and printing need native code. You build your own development app once (step 5), then reload JavaScript changes instantly.

## 1. Get the code

```sh
git clone https://github.com/professor512/Seasons.git
cd Seasons
npm install
cp .env.example .env
```

Fill in `.env` from Supabase → Project settings → API:

```
EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_KEY=<anon / publishable key>
```

These two values are public (they ship inside the app). Never put a secret key here.

## 2. Supabase

1. Create a project (pick the Mumbai region for Indian customers).
2. Link the CLI and apply the database:
   ```sh
   npx supabase login
   npx supabase link --project-ref <project-ref>
   npx supabase db push --remote
   ```
   For sample data on a test project, run `supabase/seed.sql` in the SQL editor.
3. **Email sign-in codes.** In Authentication → Emails, click **Set up SMTP** and use Gmail (`smtp.gmail.com`, port 465, your Gmail and an app password). Then edit the **Magic Link** and **Confirm signup** templates (Source view) to include:
   ```html
   <p>Your code is <strong>{{ .Token }}</strong></p>
   ```
   Set the code length to 6 under Authentication → Sign In / Providers → Email → Email OTP Length.

### Make yourself an admin

Sign in once in the app, then run this in the SQL editor:

```sql
update profiles set is_admin = true
where id = (select id from auth.users where email = 'you@example.com');
```

Reopen the Account tab, and **Store admin** appears.

## 3. Secrets

Server secrets are set with the CLI and never committed. All of them:

| Secret | What it is | Needed for |
| --- | --- | --- |
| `RAZORPAY_KEY_ID` | Razorpay API key id (`rzp_test_…` or `rzp_live_…`) | Payments |
| `RAZORPAY_KEY_SECRET` | Razorpay API key secret | Payments, refunds |
| `RAZORPAY_WEBHOOK_SECRET` | Any long random string; the same value goes in the Razorpay webhook | Webhook |
| `NOTIFY_SECRET` | Any long random string; the same value goes in Vault as `notify_secret` | All notifications |
| `GMAIL_USER` | The Gmail address emails come from | Emails |
| `GMAIL_APP_PASSWORD` | A 16-character Gmail app password | Emails |
| `SELLER_NAME`, `SELLER_ADDRESS`, `SELLER_STATE`, `SELLER_EMAIL` | Shown on invoices; `SELLER_EMAIL` also gets low-stock emails | Invoices |
| `SELLER_GSTIN` | Leave unset until GST registered | Tax invoices |
| `EXPO_ACCESS_TOKEN` | Only if Expo enhanced push security is on | Push (optional) |

Make a random string with:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Then set them:

```sh
npx supabase secrets set --remote RAZORPAY_KEY_ID=rzp_test_xxx RAZORPAY_KEY_SECRET=xxx RAZORPAY_WEBHOOK_SECRET=<random>
npx supabase secrets set --remote NOTIFY_SECRET=<another random>
npx supabase secrets set --remote GMAIL_USER=you@gmail.com GMAIL_APP_PASSWORD="abcd efgh ijkl mnop"
npx supabase secrets set --remote SELLER_NAME="Seasons" SELLER_STATE="Maharashtra" SELLER_EMAIL=you@gmail.com SELLER_ADDRESS="Shop 4, MG Road
Pune, Maharashtra 411001"
```

**Vault** (run once in the SQL editor; the second value must equal `NOTIFY_SECRET`):

```sql
select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
select vault.create_secret('<same as NOTIFY_SECRET>', 'notify_secret');
```

To change one later, use `vault.update_secret` (see [Troubleshooting](troubleshooting.md#duplicate-key-when-creating-a-vault-secret)).

## 4. Edge Functions and Razorpay webhook

Deploy every function at once:

```sh
npx supabase functions deploy --remote
```

With no names, the CLI deploys all functions in `supabase/functions`. It takes each one's login setting from `supabase/config.toml`: `razorpay-webhook` and the `notify-*` functions are called by Razorpay or the database, not by a signed-in user, so they have `verify_jwt = false`. To deploy one function: `npx supabase functions deploy notify-order --remote`.

In the Razorpay dashboard (Test mode) → Settings → Webhooks → Add:
- **URL:** `https://<project-ref>.supabase.co/functions/v1/razorpay-webhook`
- **Secret:** your `RAZORPAY_WEBHOOK_SECRET`
- **Events:** `payment.captured`, `order.paid`

## 5. Run the app

Push notifications on Android need Firebase. This is already done for this project:
- The Expo project is linked (`extra.eas.projectId` in `app.json`; `npx eas-cli init` did that).
- `google-services.json` is in the project root.
- The Firebase service account key is uploaded to EAS (`npx eas-cli credentials` → Android → Push Notifications (FCM V1)). **Never commit that key file.**

Build and install the development app (first time, and after any native change):

```sh
npm run android      # or: npm run ios  (Mac only)
```

After that, day to day:

```sh
npx expo start       # then press a to open on Android, r to reload
```

The admin area also runs in a browser: `npm run web`. Checkout and push don't work on the web.

No Android Studio? Build in the cloud and install the APK on your phone:

```sh
npx eas-cli@latest build --profile development --platform android
```

## 6. Check everything

```sh
npm run typecheck
npm run lint
```

Then try the main flow: sign in, add to cart, pay with UPI `success@razorpay`, and check the order turns **Paid**, the push arrives, and the invoice email arrives. [Features](features.md) lists everything else worth trying.
