# Overview

## What Seasons is

Seasons sells goods that only make sense at a certain time of year: Christmas lights in December, kites for Makar Sankranti, colours for Holi, diyas for Diwali. The whole shop is organised around **seasons**. A season has start and end dates, and its products appear in the app only while it is running. Upcoming seasons are shown as "coming soon" with a countdown and a **Remind me** button.

It is built for the Indian market:

- Prices are in rupees (stored in paise) and include GST.
- Payment is through **Razorpay** (UPI, cards, netbanking, wallets). There is no cash on delivery yet.
- Addresses use 6-digit PIN codes and 10-digit Indian mobile numbers.
- Delivery estimates and serviceable areas are set by PIN prefix.
- Invoices are numbered per Indian financial year (April to March). They are GST tax invoices once a GSTIN is set, and plain invoices before that.

There are two kinds of users in the same app:

- **Shoppers** browse, search, add to cart or wishlist, pay, track orders, review products, and ask for cancellations or returns.
- **Admins** (the store owner and staff) manage seasons, categories, products and stock, pack and ship orders, handle requests and questions, and watch sales. The admin area is hidden from everyone whose profile is not marked as admin.

## Tech stack

| Part | Technology | Why |
| --- | --- | --- |
| App | Expo SDK 58, React Native 0.88, React 19, TypeScript | One codebase for Android, iOS and the web |
| Navigation | Expo Router (file-based routes in `src/app`) | Screens are files; typed routes catch broken links |
| Backend | Supabase Cloud: Postgres, Auth, Storage, Edge Functions, pg_cron, pg_net, Vault | No server of our own to run |
| Payments | Razorpay Orders API, Checkout and webhooks | Standard Indian payment gateway |
| Push | Expo push service (Firebase on Android, APNs on iOS) | One API for both platforms |
| Email | Gmail SMTP with an app password, via nodemailer in an Edge Function | Free for low volume (about 500 a day) |
| Builds | EAS (Expo Application Services) | Cloud builds and app store submission |

There is no VPS or custom server. Everything server-side runs inside Supabase.

## Words used in these docs

| Term | Meaning |
| --- | --- |
| **Season** | A time-boxed collection (for example "Winter Festive", 4 Dec to 5 Jan). Products belong to at most one season. |
| **Live** | A product that is published, whose season is published, and where "now" is inside its availability window. Only live products can be bought. |
| **Category** | A type of goods (Decor & Lights, Food & Sweets…). Separate from seasons; a product has one of each. |
| **Variant / option** | A buyable version of a product, such as "Small" or "1 kg". Stock is kept per variant. A product with no real options has one variant called "Standard". |
| **Paise** | All money is stored as whole paise (₹1 = 100 paise) to avoid rounding errors. `49900` means ₹499. |
| **Admin** | A user whose `profiles.is_admin` is true. |
| **RLS** | Row Level Security: Postgres rules that decide which rows each user can read or change. |
| **Edge Function** | A small TypeScript (Deno) program hosted by Supabase, used for anything needing a secret key, such as Razorpay, email or push. |
| **Migration** | A numbered SQL file in `supabase/migrations` that changes the database. They run in order and are never edited after being applied. |
| **Dev build** | Our own build of the app that includes native modules (Razorpay, notifications, printing). Expo Go cannot run this app. |
