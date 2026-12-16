# Seasons

A mobile shop for seasonal goods in India, for Android and iOS, built with Expo (React Native), Supabase and Razorpay. Products appear only while their season is running; prices are in INR and include GST. The store owner runs everything from an admin dashboard in the same app.

**Full documentation is in [`docs/`](docs/README.md):**

- [Overview](docs/overview.md): what it does, the tech stack, and the terms used
- [Architecture](docs/architecture.md): how the pieces fit, and the security model
- [Project structure](docs/project-structure.md): where code lives, and the conventions
- [Features](docs/features.md): every shopper and admin feature
- [Database](docs/database.md), [Payments](docs/payments.md), [Notifications](docs/notifications.md)
- [Setup](docs/setup.md), [Deployment](docs/deployment.md), [Admin guide](docs/admin-guide.md), [Troubleshooting](docs/troubleshooting.md)

## Quick start

This assumes the Supabase project is already set up; otherwise see [Setup](docs/setup.md).

```sh
npm install
cp .env.example .env     # Supabase URL and anon key
npm run android          # build and install the dev app (first time, or after native changes)
npx expo start           # day to day: press a to open, r to reload
```

The app needs a development build; it does not run in Expo Go. The admin area also runs in a browser with `npm run web`.

## Checks

```sh
npm run typecheck
npm run lint
```
