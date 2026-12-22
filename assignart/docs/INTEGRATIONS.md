# Integrations

Everything here is off until you add keys to `.env` and restart. The site works without them. **None of these has been checked against the real service yet**, only against local stand-ins. Do the check at the end of each section.

Integrations in the dashboard shows which keys are present and any sync errors.

## Razorpay

1. Open an account and finish KYC. **Ask Razorpay support to confirm they accept an assignment-help business.** Payment companies restrict some academic services, and finding out after launch is worse.
2. In Test Mode, make an API key. Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`.
3. Add a webhook to `https://your-domain.com/api/webhooks/razorpay` with the events `payment.captured`, `order.paid` and `payment.failed`. Set the same secret as `RAZORPAY_WEBHOOK_SECRET`.
4. **Check:** place a test order, pay with a Razorpay test card, and see it turn Paid. Then pay again on another order, close the page straight away, and see the webhook confirm it.
5. Swap in Live keys and repeat with a small real payment.

The dashboard does not send refunds. Make them in Razorpay.

## UPI transfer

Needs no keys. Add your UPI ID in Payments and business. The QR code carries the exact amount and order ID. **Check:** scan it with your own phone and confirm the name shown is yours.

Always match the reference number in your bank app before you approve. Screenshots are easy to fake.

## Google Maps

Two keys, because one of them is visible to every visitor.

| Key | Turn on | Restrict to |
|---|---|---|
| `GOOGLE_MAPS_BROWSER_KEY` | Maps JavaScript API | Websites: your domain |
| `GOOGLE_MAPS_SERVER_KEY` | Geocoding API, Places API (New) | IP address: your server |

Google asks for a billing account. Set a daily quota on each API so a mistake cannot cost much.

Without the keys, students use phone location or type the address. A typed address is then accepted by pincode only and marked "Distance not checked" in the dashboard.

**Check:** on the Delivery step the map appears, typing shows suggestions, and an address in Jaipur is refused.

## Google Sheets and Drive

1. In Google Cloud, turn on the Sheets API and Drive API. Create a service account and a JSON key.
2. Set `GOOGLE_SERVICE_ACCOUNT_EMAIL` and `GOOGLE_PRIVATE_KEY` from that file.
3. **Sheets:** make a spreadsheet, share it with the service account's email as Editor, and set `GOOGLE_SHEET_ID` (the long part of its link). Tabs are created for you.
4. **Drive:** set `GOOGLE_DRIVE_FOLDER_ID`. Service accounts have no storage of their own, so uploads into a folder in a personal Gmail Drive are expected to fail with a quota error. Use a folder in a Shared Drive, which needs Google Workspace, or leave Drive off. Files stay safe on the server either way.
5. **Check:** place an order and wait 15 seconds. A row appears. Change the status and the same row updates.

Failed copies are tried 8 times with longer gaps, then shown in Integrations with the reason. Orders are never blocked by Google. Keep the sheet private: it holds student phone numbers.

## WhatsApp

Click to chat only. Student buttons open WhatsApp to your number, and dashboard buttons open a filled-in message that you send. Nothing is sent automatically. Automatic messages would need the WhatsApp Business Platform, which is separate work.
