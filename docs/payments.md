# Payments

Payments use **Razorpay**: UPI, cards, netbanking and wallets. The app only opens Razorpay's checkout sheet; creating orders, checking signatures and refunds all happen in Edge Functions that hold the secret key. Checkout works on Android and iOS only; the web build is for the admin area.

## The checkout, step by step

1. **The app sends the cart** (option ids and quantities), the address and an optional coupon to the `create-order` Edge Function. The user must be signed in.
2. **`place_order()` in the database** does the real work in one transaction:
   - Reads each option's price from the database. Prices sent by the app are ignored.
   - Checks each product is live and has enough stock.
   - Adds shipping (free from ₹999, otherwise ₹79).
   - Applies the coupon (`coupon_discount()`: valid, not expired, minimum order met, total and per-customer limits).
   - Reserves the stock (subtracts it now) and creates the order as `pending_payment`. The `orders_check_pincode` trigger refuses non-serviceable PIN codes.
3. **`create-order` creates a Razorpay order** for the exact total, with our order id as the receipt, and returns the Razorpay order id and the public key id. If that fails, it cancels our order and releases the stock (`cancel_order`).
4. **The app opens Razorpay Checkout.** The customer pays.
5. **Confirmation happens twice, on purpose:**
   - The app sends Razorpay's signature to `verify-payment`, which checks it with the key secret and calls `mark_order_paid()`.
   - Razorpay also calls our `razorpay-webhook` (`payment.captured` and `order.paid`), which checks the webhook signature and calls `mark_order_paid()`.
   
   `mark_order_paid()` is idempotent: whichever arrives first marks it paid, and the second does nothing. This covers a customer who closes the app mid-payment.
6. **Paid** fires the notifications: push "Order confirmed", plus the email with the invoice PDF.
7. **Unpaid orders expire.** Every 5 minutes, `expire_pending_orders()` cancels orders still unpaid after 30 minutes and releases their stock. If a payment arrives after that, the order goes to `needs_review` for an admin to decide (see the [Admin guide](admin-guide.md)).

Files: `src/lib/payments.ts`, `src/app/checkout.tsx`, `supabase/functions/create-order`, `verify-payment`, `razorpay-webhook`, `_shared/razorpay.ts`.

## Coupons

- **Percent** (1–90%, optionally capped with a maximum discount) or **flat** (in paise).
- Rules: minimum order, last day, total uses across everyone, uses per customer (default 1), and an active switch.
- The app previews the discount with `preview_coupon()`. The real discount is worked out again in `place_order()`, and it's stored on the order (`coupon_code`, `discount_paise`).
- Only admins can list coupons, so customers can't browse codes.

## Refunds

Refunds happen when an admin approves a cancel or return request (`resolve-order-request` Edge Function):

1. It checks the caller is an admin.
2. It calls Razorpay's refund API for the chosen amount (the full total by default, or less for a partial refund).
3. `finish_order_request()` records the refund id and amount, sets the order to `refunded` (or `cancelled` when the amount is ₹0), and puts the stock back if the admin chose to.
4. The status change sends the customer a "Refund issued" push.

Razorpay returns money to the original method, usually in 5–7 working days. Refunds can also be made by hand in the Razorpay dashboard. If you do that, update the order status yourself.

## Test mode

The project currently uses **test keys** (`rzp_test_…`). Test payments are free:

- **UPI:** use `success@razorpay` to succeed or `failure@razorpay` to fail.
- **Cards:** use the test cards listed in Razorpay's docs (search for "Razorpay test card details"). Any future expiry date and any CVV work.
- **Netbanking:** pick any bank, then choose Success or Failure on the test page.

Test payments and refunds show in the Razorpay dashboard while it's in Test mode.

## Going live (on hold)

Do this only when the shop is ready to launch.

1. Finish Razorpay **KYC / account activation** (business details, bank account, website or app link, and policy pages: privacy, terms, refunds and shipping).
2. In the Razorpay dashboard, switch to **Live mode** and generate live API keys.
3. In Live mode, add the webhook again: URL `https://<project-ref>.supabase.co/functions/v1/razorpay-webhook`, events `payment.captured` and `order.paid`, and a **new** secret.
4. Update the Supabase secrets:
   ```sh
   npx supabase secrets set --remote RAZORPAY_KEY_ID=rzp_live_xxx RAZORPAY_KEY_SECRET=xxx RAZORPAY_WEBHOOK_SECRET=<new secret>
   ```
   Functions read secrets at run time, so no redeploy or app update is needed. The app gets the key id from `create-order`.
5. Place one small real order, check it arrives as Paid, then refund it.
