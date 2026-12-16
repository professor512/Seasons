# Deployment

How changes get from a pull request to the live backend and to phones.

## What each kind of change needs

| You changed… | Do this after merging and `git pull` |
| --- | --- |
| Only app code (`src/`) | Nothing extra. `npx expo start`, then press `r` to reload |
| `package.json` (new or updated package) | `npm install` |
| A package with **native code**, `app.json` plugins, icons or splash | `npm install`, then rebuild: `npm run android` (and `npm run ios`) |
| A file in `supabase/migrations/` | `npx supabase db push --remote` |
| A file in `supabase/functions/<name>/` or `_shared/` | `npx supabase functions deploy <name> --remote` (for `_shared`, deploy every function that uses it, or all with `npx supabase functions deploy --remote`) |
| A new secret mentioned in the PR | `npx supabase secrets set --remote NAME=value` (no redeploy needed) |

Every PR description lists its own setup steps. Do them in order, after merging the PR's dependencies first if it says "Builds on #N".

**Order matters when a PR has both:** push the migration first, then deploy the functions, then reload or rebuild the app. That way the app never calls something that doesn't exist yet.

## Checking the backend

```sh
npx supabase migration list --remote     # local vs remote migrations; every row should have both columns
npx supabase functions list --remote     # deployed functions and versions
npx supabase secrets list --remote       # secret names (values are hidden)
```

## App builds with EAS

`eas.json` has three profiles:

| Profile | For | Command |
| --- | --- | --- |
| `development` | Your own dev app, with the dev menu, connected to `npx expo start` | `npx eas-cli@latest build --profile development --platform android` |
| `preview` | An installable test build (APK) to share with testers | `npx eas-cli@latest build --profile preview --platform android` |
| `production` | Play Store / App Store build; the version code goes up automatically | `npx eas-cli@latest build --profile production --platform all` |

`npm run android` builds a development app locally instead, which is faster if Android Studio is installed.

### Over-the-air updates (optional)

JavaScript-only changes can be pushed to installed preview or production apps without a store release, using `eas update`. This isn't set up yet. It needs `expo-updates` installed and one new build. Native changes always need a new build.

## Release checklist (on hold until launch)

1. **App identity:** change `ios.bundleIdentifier` and `android.package` in `app.json` from `com.example.seasons` to the final ID (it can't change after the first store upload). Then update Firebase with the new package, download a new `google-services.json`, and upload the FCM key again in `eas credentials`.
2. **Name, icon and splash:** `src/constants/brand.ts`, `app.json` and `assets/images` (see the comment in `brand.ts`).
3. **Policy pages:** privacy policy, terms, refund and cancellation policy, and shipping policy. Razorpay activation and the Play Store both require them.
4. **Razorpay live keys** and a live webhook ([Payments](payments.md#going-live-on-hold)).
5. **Email:** check Gmail's ~500 a day is enough, and set `SELLER_GSTIN` once registered.
6. **Supabase:** consider the Pro plan for daily backups and no pausing, and check that Auth email rate limits suit real traffic.
7. **Store listings:** screenshots, description, content rating, and the data safety form (we collect name, email, phone and address for orders).
8. Build with the `production` profile and submit with `npx eas-cli@latest submit`.
