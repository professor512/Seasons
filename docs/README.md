# Seasons documentation

Seasons is a mobile shop for seasonal goods in India (festive lights, kites, sweets, gifts). Customers shop in an Android or iOS app, pay with Razorpay, and get push notifications and an emailed invoice. The store owner runs everything from an admin dashboard inside the same app.

Start with **Overview**, then read whichever part you need.

| Document | What it covers |
| --- | --- |
| [Overview](overview.md) | What the app does, the tech stack, and the words used in these docs |
| [Architecture](architecture.md) | How the app, database, Edge Functions, Razorpay and notifications fit together, and the security model |
| [Project structure](project-structure.md) | Where things live in the code, and the conventions to follow when changing it |
| [Features](features.md) | Every shopper and admin feature, and which files implement it |
| [Database](database.md) | Tables, database functions, triggers, scheduled jobs and migrations |
| [Payments](payments.md) | Checkout, coupons, refunds, and moving Razorpay from test to live |
| [Notifications](notifications.md) | Push notifications, emails and invoices: what is sent, when, and how |
| [Setup](setup.md) | Getting the project running from scratch on a new computer |
| [Deployment](deployment.md) | Shipping changes: migrations, functions, secrets, rebuilds and releases |
| [Admin guide](admin-guide.md) | Running the shop day to day from the admin dashboard |
| [Troubleshooting](troubleshooting.md) | Errors we have hit before and how to fix them |

## Quick reference

```sh
npm install                # after every git pull that changes package.json
npx expo start             # start the dev server, then press a (Android) or r (reload)
npm run android            # rebuild the Android app (needed after native changes)
npm run typecheck          # TypeScript
npm run lint               # ESLint
npx supabase db push --remote                       # apply new database migrations
npx supabase functions deploy <name> --remote       # deploy an Edge Function
```
