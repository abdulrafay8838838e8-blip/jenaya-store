# Audit of the Jenaya store

24 December 2026. Live site: https://jenaya-store.vercel.app

**Verdict: 1. NOT READY.** Nobody can order from the live site yet, and nobody can sign in to manage it. The cause is one unfinished step: two database migrations are not applied to the live Supabase project. The same code, with every migration applied, passes 54 of 54 browser tests on a local copy.

- **Live** is what works on the public site today.
- **Local** is the same code against a local copy built from the real Supabase database API and auth server, with a small stand-in for file storage.

| | Items | Pass | Partial | Fail | Not verified | Completion |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| **Live** | 228 | 90 | 10 | 118 | 10 | **41.3%** |
| **Local** | 228 | 225 | 1 | 0 | 2 | **99.6%** |

Completion counts passes over all items except the unverified ones.

| Section (live) | Passed | Partial | Failed | Unverified |
| --- | ---: | ---: | ---: | ---: |
| GitHub | 14 | 0 | 0 | 0 |
| Vercel | 12 | 1 | 3 | 0 |
| Frontend | 23 | 4 | 0 | 0 |
| Products | 8 | 1 | 11 | 3 |
| Image storage | 2 | 0 | 8 | 3 |
| Authentication | 9 | 0 | 4 | 2 |
| Cart | 0 | 0 | 13 | 0 |
| Checkout | 0 | 0 | 23 | 1 |
| Orders | 0 | 0 | 12 | 0 |
| Inventory | 1 | 1 | 11 | 0 |
| Settings | 0 | 0 | 25 | 0 |
| Database | 8 | 2 | 5 | 0 |
| Email | 2 | 0 | 3 | 1 |
| Performance | 11 | 1 | 0 | 0 |

## Critical failures

1. **No orders can be placed.** `place_order` and `quote_cart` are missing from the live database.
2. **No administrator can exist.** The setup functions are missing too, so the dashboard is unreachable.
3. **No photo or receipt storage.** The two storage buckets do not exist yet.

All three are fixed by running `supabase/finish-live-setup.sql` once in the Supabase SQL editor. No security hole was found.

## Fixed during this audit

| Problem | Fix | Retest |
| --- | --- | --- |
| The live site was behind a Vercel login | Opened the main address, with the owner's yes | Loads in a signed-out browser |
| Nobody could reset a forgotten password | Added an emailed reset link | Test passes, including a second browser being refused |
| Product thumbnails had a blank description | Marked as decorative | Lighthouse accessibility 95 to 100, SEO 92 to 100 |
| The cart drawer overlapped the next page for a moment | Closes on click | Test passes |
| Homepage pieces linked to fixed products, so hiding one left a dead link | Links follow what is published | New test passes |
| Failed order emails left no trace | Now logged with the order number | Seen in the log |

## Not built, or limited

- Order emails need a Resend account and a verified domain.
- Password reset emails need the Site URL set in Supabase, and an email sender for anyone outside the Supabase team.
- The Instagram gallery is chosen by hand. A live feed needs access to the Instagram account.
- Orders are limited to 6 an hour for each phone number. There is no other protection against spam orders.

## Business day, step by step

Steps 1 to 20 all pass locally with "TEST PRODUCT Moon Pouch", and each result was read back from the database. On the live site only steps 8 and 9 (open the shop, find a product) work today. No test records were written to the live database.

## Lighthouse, live site, mobile

| Page | Performance | Accessibility | Best Practices | SEO |
| --- | ---: | ---: | ---: | ---: |
| Homepage | 100 | 100 | 100 | 100 |
| Product page | 100 | 100 | 100 | 100 |

Reports: [homepage](https://pagespeed.web.dev/analysis/https-jenaya-store-vercel-app/maz777413esgrfch6swbyr?form_factor=mobile), [product page](https://pagespeed.web.dev/analysis/https-jenaya-store-vercel-app-product-star-bag/vwuoxa9n8caif7gmtxymxi?form_factor=mobile).

## Every item

### GitHub

| Item | Live | Local | Evidence |
| --- | --- | --- | --- |
| Repository exists | PASS | PASS | github.com/abdulrafay8838838e8-blip/jenaya-store |
| Complete source code | PASS | PASS | Tracked files listed; a clean Vercel build from the repository succeeds |
| Frontend source | PASS | PASS | app/(store), components/store |
| Backend source | PASS | PASS | lib/actions, supabase/migrations |
| Database migrations included | PASS | PASS | 5 files in supabase/migrations |
| Supabase configuration documented | PASS | PASS | README, Database and first administrator |
| README complete | PASS | PASS | Setup, variables, migrations, admin, testing, deployment |
| .env.example exists | PASS | PASS | Present |
| .gitignore correct | PASS | PASS | .env.local ignored; only .env.example tracked |
| No credentials committed | PASS | PASS | Whole history searched for Supabase, GitHub, Resend and private keys: none |
| Meaningful commits | PASS | PASS | git log |
| Latest changes pushed | PASS | PASS | Local main equals origin/main |
| Production branch configured | PASS | PASS | main |
| GitHub connected to Vercel | PASS | PASS | Each push created a production deployment |

### Vercel

| Item | Live | Local | Evidence |
| --- | --- | --- | --- |
| Project exists | PASS | PASS | jenaya-store |
| Production deployment successful | PASS | PASS | State READY |
| Live URL accessible | PASS | PASS | Was behind a Vercel login. Fixed during this audit, then opened in a signed-out browser |
| HTTPS works | PASS | PASS | Strict-Transport-Security header present |
| Homepage loads | PASS | PASS | 200, no console errors in Lighthouse |
| All important routes work | PARTIAL | PASS | All pages return 200 and unknown products 404. Sending the tracking and newsletter forms fails |
| Images load | PASS | PASS | Checked in the browser |
| Database connection works | PASS | PASS | Products, categories and pages come from Supabase |
| Authentication works | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Product data loads | PASS | PASS | 10 products |
| Admin dashboard works | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Checkout works | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Environment variables configured | PASS | PASS | Supabase URL, publishable key, site URL |
| No secrets exposed | PASS | PASS | Only the publishable key is used; the service-role key is not used anywhere |
| Automatic deployments | PASS | PASS | Verified on several pushes |
| Production build completes | PASS | PASS | State READY |

### Frontend

| Item | Live | Local | Evidence |
| --- | --- | --- | --- |
| Reflects the brand | PASS | PASS | Gingham, doodles and real pieces from the recording |
| Consistent typography | PASS | PASS | Shared design tokens |
| Consistent colours | PASS | PASS | Shared design tokens |
| Navigation works | PASS | PASS | All internal links return 200 |
| Hero works | PASS | PASS | Live. Links now follow what is published (fixed in this audit) |
| Announcement bar works | PASS | PASS | Live |
| Category cards work | PASS | PASS | Live |
| Featured products dynamic | PASS | PASS | Live, from the database |
| Instagram link | PASS | PASS | Points to instagram.com/jenaya.pk; Instagram itself was not opened |
| Footer links work | PASS | PASS | All return 200 |
| About page | PASS | PASS | Live, 200 |
| Contact page | PARTIAL | PASS | Page works; sending a message needs migration 3 |
| FAQ page | PASS | PASS | Live, 200 |
| Policy pages | PASS | PASS | Live, 200 |
| Loading states | PASS | PASS | Shop, cart, checkout, dashboard |
| Error states | PASS | PASS | Seen live on tracking; database outage simulated locally |
| Empty states | PASS | PASS | Cart, shop, dashboard |
| Success notifications | PARTIAL | PASS | Work locally; live forms cannot succeed yet |
| No broken images | PASS | PASS | 14 pages at 5 sizes locally; homepage and product page live |
| No obvious layout issues | PASS | PASS | Screenshots reviewed |
| No accidental placeholder text | PARTIAL | PARTIAL | 6 pages carry a visible draft notice and marked gaps that only the owner can fill |
| No dead buttons | PARTIAL | PASS | Subscribe, Send message and Find my order show an error on the live site for now |
| Viewport 1440px | PASS | PASS | No sideways scroll, broken picture or text under 13px on 14 pages. Tested on the same build locally |
| Viewport 1366px | PASS | PASS | No sideways scroll, broken picture or text under 13px on 14 pages. Tested on the same build locally |
| Viewport 768px | PASS | PASS | No sideways scroll, broken picture or text under 13px on 14 pages. Tested on the same build locally |
| Viewport 390px | PASS | PASS | No sideways scroll, broken picture or text under 13px on 14 pages. Tested on the same build locally |
| Viewport 320px | PASS | PASS | No sideways scroll, broken picture or text under 13px on 14 pages. Tested on the same build locally |

### Products

| Item | Live | Local | Evidence |
| --- | --- | --- | --- |
| Retrieved from the database | PASS | PASS | Live |
| Not hardcoded | PASS | PASS | Source searched |
| Creation | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Editing | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Deletion | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Publishing | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Unpublishing | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Featured selection | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Categories work | PASS | PASS | Live |
| Descriptions save | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Prices save | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Sale prices | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Stock quantities | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Availability | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Variants work | PARTIAL | PASS | Colours show live; buying one is blocked |
| Slugs unique | PASS | PASS | Unique constraint; duplicate refused in test |
| Pages load dynamically | PASS | PASS | Live |
| Related products | PASS | PASS | Live |
| Search | PASS | PASS | Live |
| Category filter | PASS | PASS | Live |
| Price filter | NOT VERIFIED | PASS | No live product has a price yet |
| Sorting | NOT VERIFIED | PASS | No live product has a price yet |
| Sold-out display | NOT VERIFIED | PASS | No live product has a price yet |

### Image storage

| Item | Live | Local | Evidence |
| --- | --- | --- | --- |
| Storage configured | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Uploads | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Multiple uploads | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Previews | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Deletion | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Reordering | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Main image selection | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Persist after refresh | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Display on product pages | PASS | PASS | Live, with the pictures shipped with the site |
| Display after deployment | PASS | PASS | Live |
| Invalid types rejected | NOT VERIFIED | PASS | Needs the live buckets |
| Size limits | NOT VERIFIED | PASS | Needs the live buckets |
| Unauthorized uploads prevented | NOT VERIFIED | PASS | Needs the live buckets |

### Authentication

| Item | Live | Local | Evidence |
| --- | --- | --- | --- |
| Admin login | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Valid credentials accepted | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Invalid credentials rejected | NOT VERIFIED | PASS | Not tried live, because I do not type passwords into the live site |
| Sessions persist | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Logout | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Protected routes need sign-in | PASS | PASS | Live: /admin/orders goes to the sign-in page |
| Public cannot use admin functions | PASS | PASS | Live privileges checked; attempts refused locally |
| Public cannot create administrators | PASS | PASS | No write access to profiles or invites |
| Unauthorized changes rejected | PASS | PASS | Live: visitors have no insert, update or delete right on any checked table |
| Row Level Security enabled | PASS | PASS | All 20 live tables |
| Service-role key never exposed | PASS | PASS | Not used |
| Server-side validation | PASS | PASS | Server actions and database functions |
| Customer information protected | PASS | PASS | Live: visitors cannot read orders, customers or payments |
| Privileges verified server-side | PASS | PASS | Every page, action and table rule |
| Authentication errors handled | NOT VERIFIED | PASS | Tested locally, including an outage |

### Cart

| Item | Live | Local | Evidence |
| --- | --- | --- | --- |
| Add | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Remove | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Quantity updates | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Variants preserved | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Subtotal | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Shipping | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Discount codes | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Invalid codes rejected | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Expired codes rejected | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Persists after refresh | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Unavailable products | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Insufficient stock | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Validated server-side | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |

### Checkout

| Item | Live | Local | Evidence |
| --- | --- | --- | --- |
| Name | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Phone | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Email | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Address | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| City | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Notes | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Validation | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Payment selection | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Cash on delivery | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Manual payment instructions | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Payment proof | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Orders saved | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Order items saved | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Unique order numbers | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Prices recorded | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Quantities recorded | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Discounts | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Shipping charges | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Totals calculated server-side | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Stock updated | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Confirmation page | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Duplicates prevented | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Order reference shown | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Confirmation emails | NOT VERIFIED | NOT VERIFIED | Built, but needs a Resend account and a verified domain. A failing email service was tested: orders still go through |

### Orders

| Item | Live | Local | Evidence |
| --- | --- | --- | --- |
| Appear in dashboard | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Details open | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Customer details visible | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Product details correct | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Totals correct | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Payment status updates | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Order status updates (all 7) | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Internal notes | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| History recorded | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Search | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Filtering | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Persist after refresh | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |

### Inventory

| Item | Live | Local | Evidence |
| --- | --- | --- | --- |
| Stock editable | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Stock decreases with orders | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Sold-out cannot be bought | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Insufficient stock rejected | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Changes persist | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Low-stock indicators | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Categories created | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Categories edited | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Categories deleted safely | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Category images | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Category descriptions | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Category visibility | PARTIAL | PASS | Hidden categories stay hidden live; switching needs an administrator |
| Products in the right categories | PASS | PASS | Live |

### Settings

| Item | Live | Local | Evidence |
| --- | --- | --- | --- |
| Discount creation | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Percentage | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Fixed | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Expiry | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Usage limits | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Minimum order | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Disabled codes | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Brand information | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Logo | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Contact information | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| WhatsApp number | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Instagram URL | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Shipping charges | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Free shipping threshold | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Payment methods | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Payment instructions | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Announcement bar | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Policies | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Hero heading | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Hero description | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Hero images | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Featured products chosen | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Homepage announcements | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Homepage sections managed | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |
| Instagram links | FAIL | PASS | Blocked on the live site: no administrator can exist until the setup file runs |

### Database

| Item | Live | Local | Evidence |
| --- | --- | --- | --- |
| Required tables | PASS | PASS | 20 tables live |
| Relationships | PASS | PASS | Checked live: no product without a category or main photo |
| Foreign keys | PASS | PASS | 18 live |
| Constraints | PASS | PASS | 46 checks and 13 unique constraints live |
| Indexes | PASS | PASS | 58 live |
| Timestamps | PASS | PASS | Defaults and triggers |
| Migrations available | PARTIAL | PASS | All in GitHub; 3 of 5 applied live |
| Row Level Security | PASS | PASS | All tables |
| Customer records persist | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Product records persist | PASS | PASS | Live |
| Orders persist | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Order items persist | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Payments persist | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Settings persist | PARTIAL | PASS | Starting settings are stored; changing them needs an administrator |
| Newsletter persists | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |

### Email

| Item | Live | Local | Evidence |
| --- | --- | --- | --- |
| Newsletter sign-up | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Addresses stored | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Duplicates handled | FAIL | PASS | Blocked on the live site: migrations 3 and 4 are not applied yet |
| Order confirmation email | NOT VERIFIED | NOT VERIFIED | Needs a Resend account |
| Email errors handled | PASS | PASS | Ran every test with a broken email service; failures are logged and orders continue |
| No false success messages | PASS | PASS | Live: the form shows an error, not a success |

### Performance

| Item | Live | Local | Evidence |
| --- | --- | --- | --- |
| Images optimized | PASS | PASS | WebP through the Next.js image service |
| Images sized | PASS | PASS | Responsive sizes |
| Lazy loading | PASS | PASS | Below the first screen |
| No major delays | PASS | PASS | Lighthouse mobile performance 100 |
| Metadata | PASS | PASS | Lighthouse SEO 100 |
| Product metadata | PASS | PASS | Title, description, canonical, share image; price data once priced |
| Sitemap | PASS | PASS | Live |
| Robots.txt | PASS | PASS | Live |
| Readable URLs | PASS | PASS | /product/star-bag |
| No duplicate requests | PASS | PASS | Counted on 3 pages: none |
| No major console errors | PASS | PASS | Local crawl of 14 pages; Lighthouse Best Practices 100 |
| No runtime errors | PARTIAL | PASS | One in the live log: track_order is missing until migration 3 runs |
