# Project status

23 December 2026. Not deployed.

## Implemented and tested

- 24 public pages, with one for each of five services and four free guides, and a 3D homepage with a still-image fallback
- Search: pages are drawn on the server, with titles, link previews, sitemap, robots and structured data. See [SEO.md](SEO.md)
- Order form in four steps, saved in the tab as you type, checked again on the server
- Page-wise pricing by work type, managed in the dashboard. Class never affects price
- College and special work by quotation: send, accept, decline, replace
- File upload with progress, removal, and type and size checks
- Service area by distance from a pin, and by pincode when there is no pin
- UPI transfer with QR and manual approval. Cash with confirmed collection. Optional advance
- Order tracking with 11 statuses and address change requests
- Dashboard: overview, orders, quotations, payments, deliveries, messages, students, files, analytics, CSV export, activity log, pricing, service area, payment and business settings, website content, WhatsApp templates, integrations, account
- WhatsApp click to chat

## Implemented, not verified with the real service

| Feature | Needs |
|---|---|
| Razorpay checkout, webhook | Key ID, key secret, webhook secret |
| Map with pin, address suggestions, address lookup | Two Google Maps keys |
| Google Sheets copy | Service account, sheet ID |
| Google Drive copy | Service account, Shared Drive folder ID |

## In progress

Nothing is half built. What is left is listed below.

## Needs a decision or information from the owner

- Real prices, UPI ID, email, opening hours, full address
- Domain and hosting
- Razorpay's written answer that they accept this type of business
- Legal review of the Privacy, Terms and Refunds pages
- A read through `shared/src/services.ts`: the words on the service pages describe how you work, so they must be true
- Real student reviews, with permission. The section stays hidden until there is one

## Not implemented

- Verified parental consent. Students in classes 8 to 12 are mostly under 18, and India's Digital Personal Data Protection Act asks for verifiable consent from a parent for children's data. The form has only a confirmation box. Get advice on what is enough before you advertise to schools
- Refunds from the dashboard. Make them in Razorpay or your UPI app
- Automatic WhatsApp, SMS or email messages, including to the admin. New orders show in the dashboard only
- OTP check of the student's phone number
- "Forgot password" by email. Reset with `admin:create`
- Different permission levels for staff. Every admin can do everything
- Hindi version

## Known limits

- One running copy only: rate limits and the sync worker are in memory
- Uploaded files are on the server's disk and are not scanned for viruses
- The file list shows the latest 200 files

## Next

1. Set prices and UPI ID, deploy, place a test order
2. Take the first orders with UPI and cash. Neither needs a third-party account
3. Add Google Maps keys, then Razorpay
