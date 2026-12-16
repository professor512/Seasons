# Admin guide

How to run the shop from the app. Open **Account → Store admin**. If you don't see it, your account isn't an admin yet; see [Setup](setup.md#make-yourself-an-admin).

The admin area also works in a browser (`npm run web`), which is handier for typing product details. Printing packing slips and the CSV file picker work there too.

## Every day

1. **Open the dashboard.** "Needs attention" shows only what is waiting. Pull down to refresh.
2. **Payments to check** (Under review): the payment arrived after the order had already expired (the customer took more than 30 minutes to pay), so its stock was released. Check the stock is still there. The Orders screen can't move these orders on yet, so for now do it in the Supabase table editor (`orders` table): if you can fulfil it, set the status to `paid` and lower the stock by hand, because its reservation was released. If you can't, refund it from the Razorpay dashboard and set the status to `refunded`.
3. **Orders to pack** (Paid):
   - Tap **Print packing slips (N)** to print one A4 page per order: big PIN, phone number, and a checkbox per item.
   - Pack, then tap **Mark packed**. The customer gets a push.
4. **Ready to ship** (Packed): book the courier, then tap **Mark shipped**, pick the courier and enter the tracking number (and link, if you have one). The customer gets a push that it's on its way.
5. When the courier confirms delivery, **Mark delivered**. This opens reviews and the 7-day return window for the customer.
6. **Requests**: approve or reject cancellations and returns (see below).
7. **Questions to answer**: answer from **Reviews & questions**. The answer makes the question public on the product page.
8. **Low on stock**: restock from **Low stock**, or with a CSV.

## Cancellations, returns and refunds

A customer can ask to **cancel** while an order is Paid or Packed, and to **return** within 7 days of delivery. Only one open request per order is allowed. The order list warns you if a request is waiting, so you don't ship a cancelled order.

In **Requests**:
- **Approve**: choose the refund amount (the full total by default; lower it for a partial refund, for example to keep shipping on a return) and whether to **put the stock back**. The refund goes through Razorpay to the original payment method, usually within 5–7 working days. The order becomes Refunded (or Cancelled if the refund is ₹0).
- **Reject**: add a note. The customer gets a push with your note.

## Running a season

1. **Seasons → add** with start and end dates, an accent colour and a tagline. Leave it unpublished while you set it up.
2. Add products to it, one by one or with **Bulk upload**. New products start as drafts.
3. Publish the products, then publish the season. Before the start date it shows as **Coming soon** with a countdown. Customers can tap Remind me.
4. On the start date, products appear on their own, and everyone who tapped Remind me gets a "Season is live!" push within 10 minutes.
5. After the end date the products disappear from the shop by themselves. You don't need to unpublish anything.

A product can override its season's dates with its own available-from and available-until dates.

## Bulk upload (CSV)

Make a spreadsheet with a header row and save it as CSV. The minimum is `name,price`. Full columns:

| Column | Notes |
| --- | --- |
| `name` | Rows with the same name become options of one product, matched to an existing product of that name too |
| `price` | Selling price in rupees, for example `299`; required for a new product |
| `mrp` | Optional; shows the discount badge |
| `option` | Like `Small` or `1 kg`; empty means Standard |
| `sku` | Optional. **A row with an existing SKU only updates that option's stock, price and alert level**, so a sheet of `sku,stock` is a restock sheet |
| `stock` | Number in stock |
| `option_price` | Optional price for this option |
| `season`, `category` | Name or slug, for example `diwali` or `Puja Essentials`; they must already exist |
| `images` | https links separated by `\|` or spaces |
| `gst_rate`, `hsn` | GST defaults to 18 |
| `published` | `yes` to go live now; otherwise a draft |
| `low_stock_alert` | Alert level; default 5 |

The preview lists every problem with its row number. If any row fails on save, nothing is imported. The maximum is 2000 rows per file.

## Coupons

Codes are upper-case letters, digits, `-` and `_` (3–20 characters). Percent coupons can be up to 90%, and you can cap them with a maximum discount. Set a minimum order, a last day, a total use limit and a per-customer limit (default 1). Customers can't see the list of codes; share the ones you want people to use.

## Delivery areas

Zones are by the start of the PIN code. `4` covers all of Western India, and `411` covers just Pune; the longest match wins, and the default zone covers the rest of India. Mark a zone as "We don't deliver here" to block orders there; checkout refuses those PINs.

## Low-stock alerts

Each option alerts when its stock drops to its level (default 5): a push to every admin phone, and an email to `SELLER_EMAIL` if Gmail is set up. It fires once per drop and re-arms after you restock above the level. Set the level to 0 to hear only when it sells out.

## Customers

**Customers** lists everyone who signed up, highest spenders first, with paid orders, last order and city. Tap an email or phone number to contact them.

## Making someone else an admin

They sign in once in the app. Then, in the Supabase dashboard SQL editor:

```sql
update profiles set is_admin = true
where id = (select id from auth.users where email = 'their@email.com');
```

To remove access, set it back to `false`.
