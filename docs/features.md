# Features

Each feature lists what it does, the rules behind it, and the main files.

## For shoppers

### Browsing
- **Home** shows a banner carousel of the seasons running now, season chips, a category grid, "Recently viewed", "Best deals" (biggest discounts), one row per live season with "Ends in N days", and **Coming soon** seasons with a countdown and a **Remind me** button.
  Files: `src/app/(tabs)/index.tsx`, `components/hero-carousel.tsx`, `product-row.tsx`, `category-grid.tsx`.
- **Season and category pages** list live products with sort chips (Recommended, Best discount, Top rated, price).
  Files: `src/app/season/[slug].tsx`, `src/app/category/[slug].tsx`, `lib/sort.ts`.
- **Only live products are shown or sold.** A product is live when it and its season are published and now is inside its window. The window is the product's own `available_from`/`available_until` dates, or the season's dates if those aren't set. This is enforced by `product_is_live()` in the database, not only in the app.

### Search
- Free-text search, plus a filter panel: category, price band, minimum discount (10/25/50%), in stock only, and 4★ and above. The filter button shows how many filters are on.
- When not searching, it shows **Recently viewed** (the last 12 products opened on this device) and **Popular searches** (category shortcuts).
  Files: `src/app/(tabs)/search.tsx`, `lib/filters.ts`, `lib/recent.ts`.

### Product page
- Photo carousel, price with MRP and discount, rating badge, option picker (size, weight and so on), a low-stock warning, and add to cart.
- **Notify me** on a sold-out option. You get a push when it is back in stock (once).
- **Wishlist** heart (also on product cards). Saved to your account.
- **Delivery check**: enter a PIN code to see "Delivery in 2–4 days" or "We don't deliver here yet". The PIN is remembered.
- **Reviews**: average rating and the reviews. Only customers whose order with that product was delivered can review (one review each, editable).
- **Questions and answers**: anyone signed in can ask. Questions become public only once an admin answers.
- **More from this season** row.
  Files: `src/app/product/[id].tsx`, `components/product-reviews.tsx`, `product-questions.tsx`, `delivery-check.tsx`, `wishlist-button.tsx`.

### Cart and checkout
- The cart is saved on the device, one cart per account (and one for guests). It shows savings against MRP.
- **Shipping** is free from ₹999, otherwise ₹79 (`shipping_fee()` in the database).
- **Checkout** (signed in only): pick a saved address or add one (PIN and mobile number are checked), see the delivery estimate, apply a **coupon**, then pay with Razorpay. Pay is disabled if the PIN isn't serviceable.
- The server re-prices everything; see [Payments](payments.md).
  Files: `src/app/(tabs)/cart.tsx`, `src/app/checkout.tsx`, `providers/cart.tsx`, `lib/payments.ts`.

### Orders
- Order list and order detail with a status timeline (Paid → Packed → Shipped → Delivered), courier and tracking link, price breakdown and address.
- **Cancel** while the order is Paid or Packed, or **return** within 7 days of delivery. Pick a reason; the admin approves or rejects. Approval refunds through Razorpay.
- **Rate this item** link on delivered items.
- **Buy again**: puts the items of a past order back in the cart at today's prices, skipping anything out of stock or out of season.
  Files: `src/app/orders/[id].tsx`, `components/order-timeline.tsx`, `order-request-section.tsx`, `lib/reorder.ts`.

### Account and sign-in
- Sign in with a 6-digit code sent by email (no password).
- Account tab: My orders, My wishlist, Order notifications (turns push on), Store admin (admins only), Sign out.

### Notifications the shopper gets
Order confirmed, packed, shipped (with courier), delivered, cancelled and refunded; back in stock; season is live; a reply when a request is rejected; and the order confirmation **email with invoice PDF**. See [Notifications](notifications.md).

## For admins

Open **Account → Store admin**. Everything below is in `src/app/admin/`.

### Dashboard (`index.tsx`)
- Revenue for **today** and the **last 7 days**, with the change against yesterday and last week.
- **Needs attention**: orders to pack, ready to ship, payments to check, cancel and return requests, questions to answer, and low stock. Only items with work show, and each opens the right screen.
- A 14-day revenue chart, the 5 most recent orders, and tiles for every section. Two columns on tablets and the web.

### Catalogue
- **Seasons** (`seasons.tsx`): name, tagline, accent colour, start and end dates, publish switch.
- **Categories** (`categories.tsx`): name, icon, colour, publish switch.
- **Products** (`products.tsx`, `product-new.tsx`, `product/[id].tsx`): details, price, MRP, GST rate, HSN, season, category, multiple photos, options with their own price and SKU, quick stock − / +10 buttons, publish switch.
- **Bulk upload** (`import.tsx`): import many products, or restock by SKU, from a CSV file or pasted rows. Every row is checked first, and the import is all or nothing. The columns are explained on the screen.
- **Low stock** (`low-stock.tsx`): options at or below their alert level (default 5), with stock and alert level editable. You get a push, and an email if Gmail is set up, the moment an option drops to its level.

### Selling
- **Orders** (`orders.tsx`): tabs for Paid, Packed, Shipped, Under review and Delivered. Move an order to the next step. Shipping asks for courier and tracking number (the tracking link is optional). Warns if the customer has asked to cancel. **Packing slip** per order, or **Print packing slips (N)** for a whole tab: A4, one per order, which can also be saved as PDF.
- **Sales report** (`sales.tsx`): 7, 30 or 90 days. Revenue, orders, average order, items sold, revenue per day, by category, by season, and top products.
- **Customers** (`customers.tsx`): everyone who signed up, sorted by spend, with orders, last order, city, and tap to email or call. Searchable.
- **Coupons** (`coupons.tsx`): percent or flat, minimum order, maximum discount, last day, total and per-customer limits, active switch. Customers can't see the list of codes.

### Service
- **Requests** (`requests.tsx`): cancel and return requests. Approve (choose the refund amount and whether to put stock back) or reject with a note.
- **Reviews & questions** (`feedback.tsx`): answer questions, and hide or show reviews.
- **Delivery areas** (`delivery.tsx`): zones by PIN prefix (for example `411` for Pune) with delivery days, or marked as not delivered. The longest matching prefix wins; the default zone covers everything else. Zones can be added, edited (including the prefix) and deleted.

## Not built yet

Cash on delivery, Razorpay live mode, policy pages (privacy, terms, refunds, shipping), the final app name and ID, and store publishing. These are on hold until launch.
