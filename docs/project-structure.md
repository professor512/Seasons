# Project structure

```
seasons/
├── app.json                 App name, IDs, icons, splash, plugins, EAS project id
├── eas.json                 EAS build profiles: development, preview, production
├── google-services.json     Firebase config for Android push (no secrets in it)
├── .env                     EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_KEY (not committed)
├── .env.example             Template for .env
├── assets/                  Icons, splash image, fonts
├── docs/                    This documentation
├── src/
│   ├── app/                 Screens. Every file is a route (Expo Router)
│   ├── components/          Reusable UI pieces
│   ├── constants/           Brand, theme colours, category icons
│   ├── hooks/               Colour-scheme hooks
│   ├── lib/                 Data access, business logic, helpers (no UI)
│   ├── providers/           App-wide state: auth, cart, wishlist
│   └── types/               Type declarations for untyped packages
└── supabase/
    ├── config.toml          Local Supabase settings and which functions need a login
    ├── migrations/          Database schema, security rules and functions, in order
    ├── functions/           Edge Functions (Deno + TypeScript)
    │   └── _shared/         Code shared by functions: Razorpay, push, mailer, invoice PDF
    └── seed.sql             Sample seasons and products for a local database
```

## Screens (`src/app`)

| Route | File | Who |
| --- | --- | --- |
| `/` Home | `(tabs)/index.tsx` | everyone |
| `/search` | `(tabs)/search.tsx` | everyone |
| `/cart` | `(tabs)/cart.tsx` | everyone |
| `/account` | `(tabs)/account.tsx` | everyone |
| `/season/[slug]` | `season/[slug].tsx` | everyone |
| `/category/[slug]` | `category/[slug].tsx` | everyone |
| `/product/[id]` | `product/[id].tsx` | everyone |
| `/sign-in` | `sign-in.tsx` | guests |
| `/checkout` | `checkout.tsx` | signed in |
| `/orders`, `/orders/[id]` | `orders/index.tsx`, `orders/[id].tsx` | signed in |
| `/wishlist` | `wishlist.tsx` | signed in |
| `/admin/...` | `admin/*.tsx` | admins (guarded in `admin/_layout.tsx`) |

`_layout.tsx` files set up navigation. The root one wraps the app in the auth, cart and wishlist providers and registers for push.

## Library (`src/lib`)

| File | What it does |
| --- | --- |
| `supabase.ts` | The Supabase client. Reads the two `EXPO_PUBLIC_` variables |
| `types.ts` | TypeScript types matching the database tables |
| `catalog.ts` | Seasons, categories and products queries; `productPrice`, `totalStock` |
| `filters.ts`, `sort.ts` | Search filters and sort orders (client-side) |
| `recent.ts` | Recently viewed products, kept on the device |
| `payments.ts` (`.web.ts`) | Runs checkout: create-order, Razorpay sheet, verify-payment |
| `coupons.ts` | Coupon preview at checkout |
| `delivery.ts` | PIN code check and delivery estimate text |
| `addresses.ts` | Saved addresses |
| `order-requests.ts` | Cancel and return requests (customer and admin side) |
| `reorder.ts` | "Buy again": which items of a past order can go back in the cart |
| `reviews.ts` | Reviews and product questions |
| `stock-alerts.ts` | "Notify me when back in stock" |
| `notifications.ts` (`.web.ts`) | Push permission and token registration |
| `admin.ts` | Low-stock list and customer list for admins |
| `packing-slip.ts` | Builds packing slip HTML and opens the print dialog |
| `csv.ts`, `product-import.ts` | CSV reading and validation for bulk upload |
| `pick-text-file.ts` (`.web.ts`) | File picker for the CSV |
| `images.ts` | Picking a product photo, cropping it square and uploading it to Storage |
| `confirm.ts` | Yes/no dialog that works on phones and the web |
| `format.ts` | Rupees, dates, status labels, shipping estimate |
| `errors.ts` | Turning any error into a readable message |
| `use-async.ts` | The data-loading hook used by most screens |

## Conventions

These matter because the linter and the React Compiler enforce some of them.

- **Money is in paise** everywhere in code and the database. Format only for display with `formatPaise`.
- **Load data with `useAsync(key, load)`**. Put every input in the key (`order:${id}`), so a change reloads the data. Call `reload()` after a change.
- **No `setState` directly inside `useEffect`, and no `Date.now()` during render.** Both fail lint. Compute inside the loader, or use `useState(() => Date.now())`.
- **Platform-specific code goes in `name.web.ts`** next to `name.ts`. Metro picks the right one.
- **Text uses `T` from `components/ui.tsx`**, with variants `title`, `heading`, `body`, `muted`, `small` and `price`. Colours come from `useColors()` so dark mode works.
- **Brand settings** (name, colours, return address on packing slips) are in `src/constants/brand.ts`.
- **Routes are typed.** After adding a screen, start the dev server once so `expo-env.d.ts` and the route types update, or `tsc` will complain about the new path.
- **Database changes are new migration files**, named `YYYYMMDDHHMMSS_what.sql`. Never edit one that has already been pushed.
- **Every new table needs** `enable row level security`, policies, and explicit `grant`s for `anon`, `authenticated` and `service_role`. Note that `upsert` needs the UPDATE grant; use `upsert(..., { ignoreDuplicates: true })` for tables that only grant insert.
- **New native modules** (anything with native code) need `npx expo install <package>` and then a rebuild (`npm run android`). A plain reload is not enough.

## Checks before a PR

```sh
npm run typecheck
npm run lint
```
