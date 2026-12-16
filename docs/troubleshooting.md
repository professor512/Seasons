# Troubleshooting

Problems we have actually run into, and the fix for each.

## App and build

### `Unable to resolve "some-package" from "src/..."` after `git pull`
The pull added a package that isn't installed yet. Stop the dev server, then:
```sh
npm install
npm run android      # if the package has native code (the PR will say "rebuild")
```

### A new feature crashes, or says a native module is missing
Native code changed (for example printing or the file picker) but the app on your phone is the old build. Pressing `r` only reloads JavaScript. Rebuild once with `npm run android`.

### The app won't open in Expo Go
That's expected. This app needs native modules Expo Go doesn't have. Use your development build (`npm run android`, or an EAS development build).

### `tsc` complains about a route that exists
The typed route list is out of date. Run `npx expo start` once (it regenerates `expo-env.d.ts` and the route types), then run `npm run typecheck` again.

### Lint: "setState in effect" or "impure function during render"
The React Compiler rules forbid `setState` directly inside `useEffect`, and calling `Date.now()` while rendering. Compute values inside the loader, or use `useState(() => Date.now())`. See [Project structure](project-structure.md#conventions).

### Missing `EXPO_PUBLIC_SUPABASE_URL`
There is no `.env`. Run `cp .env.example .env` and fill it in, then restart `npx expo start` (env changes need a restart).

## Database

### `permission denied for table …`
The role lacks a `grant` for that action. Two common causes:
- A new table without grants. Add them in a new migration.
- **`upsert()` on a table that only grants insert.** Upsert becomes `INSERT … ON CONFLICT DO UPDATE`, which needs UPDATE rights. Use `upsert(row, { onConflict: '…', ignoreDuplicates: true })`. This bug broke the wishlist heart, Remind me and Notify me until it was fixed.

### `new row violates row-level security policy`
The policy refused the row. Check you are signed in as the right user, or as an admin for admin tables. For reviews, the user must have a **delivered** order containing the product.

### `npx supabase db push` says it is up to date, but the change isn't there
Without `--remote` it targets a local database. Use `npx supabase db push --remote`, then check with `npx supabase migration list --remote`.

### Duplicate key when creating a Vault secret
`vault.create_secret` only creates. To change an existing one:
```sql
select vault.update_secret(
  (select id from vault.secrets where name = 'project_url'),
  'https://<project-ref>.supabase.co'
);
```

## Notifications and email

### No push notifications
Check in order:
1. Is it a dev or store build on a **real phone**? (No push in Expo Go, the web or most emulators without Google Play.)
2. Did the user allow notifications? (Account → Order notifications.)
3. Do both Vault secrets exist, and does `notify_secret` equal `NOTIFY_SECRET`? `select status_code, content from net._http_response order by created desc limit 10;` shows **401** if they differ and **404** if the function isn't deployed.
4. Android: is the FCM V1 key uploaded in `npx eas-cli credentials`?
5. Look at the function's logs in the Supabase dashboard.

### No order email
1. Are `GMAIL_USER` and `GMAIL_APP_PASSWORD` set? The password must be an **app password**, not your normal Gmail password, and 2-step verification must be on.
2. Function logs for `notify-order` show the mail error, for example `Invalid login` for a wrong app password.
3. The email is sent once, when the order becomes Paid. Already-paid orders won't send again.

### A new app password
Create one in Google Account → Security → App passwords. Update it in **both** places it's used:
```sh
npx supabase secrets set --remote GMAIL_APP_PASSWORD="new pass word here"
```
and in Supabase → Authentication → Emails → SMTP settings (for sign-in codes). Spaces are fine.

## Payments

### Pay button does nothing or errors at once
- The cart may contain something no longer live or in stock. The error message says which.
- The delivery PIN may not be serviceable (Pay is disabled, and the estimate says so).
- `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` must be set and from the same mode (both test or both live).

### Paid in Razorpay but the order still says "Awaiting payment"
The app couldn't call `verify-payment` (for example the app was closed), and the webhook isn't reaching us. Check the webhook URL, secret and events in Razorpay, and the `razorpay-webhook` logs. After 30 minutes the order is cancelled; a late payment then shows under **Payments to check** in admin.

## Admin

### I can't see Store admin
Your `profiles.is_admin` is false. See [Setup](setup.md#make-yourself-an-admin). Sign out and in again if it still doesn't appear.

### Delete or confirm buttons do nothing in the browser
`Alert.alert` with buttons doesn't work on the web. Use `confirm()` from `src/lib/confirm.ts`, which falls back to the browser's dialog.
