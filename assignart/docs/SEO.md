# Search engines

## How it works

- `client/src/entry-server.tsx` draws every public page on the server, so the full text is in the HTML. The order form, tracking and dashboard are drawn in the browser.
- `shared/src/pages.ts` holds each page's title and description. `shared/src/services.ts` holds the words of the five service pages.
- `server/src/meta.ts` adds the tags, the address each page should be known by, and structured data: the business, services, breadcrumbs and questions.
- Prices go into structured data only after you save a real price. Sample rates never do.
- Switching a service off in the dashboard removes its page and its sitemap entry.

## At launch

1. Set `SITE_URL` to the real `https://` address and `ALLOW_INDEXING=true`. Until then every page says noindex.
2. Add the site to Google Search Console and submit `/sitemap.xml`. `GOOGLE_SITE_VERIFICATION` takes its code.
3. Test a service page in Google's Rich Results Test. This has not been done, because it needs a public address.
4. Create a Google Business Profile with the same name, phone number and area as the site. For "near me" searches this matters more than anything on the site.

## Know before you advertise

Google Ads does not allow "academic cheating services" ([policy](https://support.google.com/adspolicy/answer/6016086?hl=en)). An ad for doing a student's assignment may be refused, and repeated ads can suspend the account. Plan for search, WhatsApp and word of mouth.

## What decides ranking from here

No code can promise a position. What helps: real photos of finished files, honest reviews on the Business Profile, links from local pages, and new pages only when there is something useful to say.
