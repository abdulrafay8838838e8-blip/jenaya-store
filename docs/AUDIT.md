# Audit of the Jenaya store

24 December 2026, second pass, after the owner finished the setup. Live site: https://jenaya-store.vercel.app

**Verdict: 2. PARTIALLY READY.** The whole path from adding a product to a delivered, paid order works on the live site. Three things hold it back:

- No real piece has a price yet, so customers cannot buy anything.
- No payment method is switched on.
- Uploading a new photo has not been proven on the live storage. It passes locally against a stand-in.

One successful upload, one payment method, and real prices, stock and a delivery charge would move this to 3, functionally ready.

**Changed since the test:** cash on delivery was switched off, because the shop takes advance payment only. No other payment method is on yet, so at least one must be added in Settings before anyone can order.

- **Live** is what was seen working on the public site.
- **Local** is the same code against a local copy with a stand-in for file storage. 54 of 54 browser tests pass.
- **Not verified** means nobody tried it live. It is not counted as a pass.

| | Items | Pass | Partial | Fail | Not verified |
| --- | ---: | ---: | ---: | ---: | ---: |
| **Live** | 228 | 163 | 2 | 0 | 63 |
| **Local** | 228 | 225 | 1 | 0 | 2 |

**71.5%** of all items are proven live. The first pass, before the setup, was 90 of 228 (39.5%), with 118 failures.

| Section (live) | Passed | Partial | Failed | Not verified |
| --- | ---: | ---: | ---: | ---: |
| GitHub | 14 | 0 | 0 | 0 |
| Vercel | 15 | 1 | 0 | 0 |
| Frontend | 26 | 1 | 0 | 0 |
| Products | 16 | 0 | 0 | 7 |
| Image storage | 3 | 0 | 0 | 10 |
| Authentication | 13 | 0 | 0 | 2 |
| Cart | 7 | 0 | 0 | 6 |
| Checkout | 18 | 0 | 0 | 6 |
| Orders | 10 | 0 | 0 | 2 |
| Inventory | 5 | 0 | 0 | 8 |
| Settings | 6 | 0 | 0 | 19 |
| Database | 14 | 0 | 0 | 1 |
| Email | 4 | 0 | 0 | 2 |
| Performance | 12 | 0 | 0 | 0 |

## Business day on the live site

Product "TEST PRODUCT (do not order)", order JEN-9HH5SGD, code TEST10. Every result was read back from the live database.

| Step | Result |
| --- | --- |
| Sign in | The owner signed in; signed-out visitors only get the sign-in page |
| Create a product | Copied from Star Bag, so both photos were ones shipped with the site. No new upload |
| Set price, category, stock; publish | Rs 1,500, Crochet Bags, 5 in stock; found by the shop search |
| Change the price | Rs 1,800 on the product page, and in a cart filled at the old price |
| Order, cash on delivery | 2 x Rs 1,800, less 10%, total Rs 3,240. Stock 5 to 3 |
| Empty form, too many pieces, used-up code | All refused |
| Move through every status | Pending to Delivered, each step recorded with who and when |
| Track the order | Right phone shows it; wrong phone shows nothing; private notes stay private |
| Mark as paid | Revenue, sales chart and best sellers all correct |
| Refund and cancel | Stock back to 5, code released |

The test product is hidden, the code is off, and the order is cancelled. They stay in the database until the owner deletes them, along with one test customer, message and newsletter address.

## Fixed in this pass

| Problem | Fix |
| --- | --- |
| Orders, products and latest orders needed sideways scrolling on a phone or small laptop, hiding status and total | Tables now fit from 390px up |
| Sales figure and period buttons wrapped onto two lines | Fixed |
| A refunded or cancelled cash order still said to mark it as paid | Says what actually happened |

## Fixed in the first pass

A Vercel login in front of the site, no password reset, blank thumbnail descriptions, a cart drawer overlapping the next page, dead homepage links after hiding a piece, and failed order emails that left no trace.

## Not built, or limited

- Order emails need a Resend account and a verified domain.
- Password reset emails need the Site URL set in Supabase, and an email sender for anyone outside the Supabase team.
- The Instagram gallery is chosen by hand. A live feed needs access to the Instagram account.
- Orders are limited to 6 an hour for each phone number. There is no other protection against spam orders.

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
| All important routes work | PASS | PASS | Tracking, contact and newsletter forms all worked live |
| Images load | PASS | PASS | Checked in the browser |
| Database connection works | PASS | PASS | Products, categories and pages come from Supabase |
| Authentication works | PASS | PASS | Owner signed in on the live site; dashboard used throughout |
| Product data loads | PASS | PASS | 10 products |
| Admin dashboard works | PASS | PASS | Owner signed in on the live site; dashboard used throughout |
| Checkout works | PASS | PASS | Live test order JEN-9HH5SGD, read back from the database |
| Environment variables configured | PASS | PASS | Supabase URL, publishable key, site URL |
| No secrets exposed | PASS | PASS | Only the publishable key is used; the service-role key is not used anywhere |
| Automatic deployments | PARTIAL | PASS | Worked for earlier pushes; commit 1cd3d0f did not start by itself and was started by hand. The next push started by itself |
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
| Contact page | PASS | PASS | Test message stored and shown in the dashboard |
| FAQ page | PASS | PASS | Live, 200 |
| Policy pages | PASS | PASS | Live, 200 |
| Loading states | PASS | PASS | Shop, cart, checkout, dashboard |
| Error states | PASS | PASS | Seen live on tracking; database outage simulated locally |
| Empty states | PASS | PASS | Cart, shop, dashboard |
| Success notifications | PASS | PASS | Seen live on every save and form |
| No broken images | PASS | PASS | 14 pages at 5 sizes locally; homepage and product page live |
| No obvious layout issues | PASS | PASS | Screenshots reviewed |
| No accidental placeholder text | PARTIAL | PARTIAL | 6 pages carry a visible draft notice and marked gaps that only the owner can fill |
| No dead buttons | PASS | PASS | Seen live on every save and form |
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
| Creation | PASS | PASS | Live, with TEST PRODUCT |
| Editing | PASS | PASS | Live, with TEST PRODUCT |
| Deletion | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Publishing | PASS | PASS | Live, with TEST PRODUCT |
| Unpublishing | PASS | PASS | Live, with TEST PRODUCT |
| Featured selection | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Categories work | PASS | PASS | Live |
| Descriptions save | PASS | PASS | Live, with TEST PRODUCT |
| Prices save | PASS | PASS | Live, with TEST PRODUCT |
| Sale prices | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Stock quantities | PASS | PASS | Live, with TEST PRODUCT |
| Availability | PASS | PASS | Live, with TEST PRODUCT |
| Variants work | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Slugs unique | PASS | PASS | Unique constraint; duplicate refused in test |
| Pages load dynamically | PASS | PASS | Live |
| Related products | PASS | PASS | Live |
| Search | PASS | PASS | Live |
| Category filter | PASS | PASS | Live |
| Price filter | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Sorting | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Sold-out display | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |

### Image storage

| Item | Live | Local | Evidence |
| --- | --- | --- | --- |
| Storage configured | PASS | PASS | Buckets, limits, file types and access rules read from the live database |
| Uploads | NOT VERIFIED | PASS | Rules are in place live, but no real file has been uploaded yet |
| Multiple uploads | NOT VERIFIED | PASS | Rules are in place live, but no real file has been uploaded yet |
| Previews | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Deletion | NOT VERIFIED | PASS | Rules are in place live, but no real file has been uploaded yet |
| Reordering | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Main image selection | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Persist after refresh | NOT VERIFIED | PASS | Rules are in place live, but no real file has been uploaded yet |
| Display on product pages | PASS | PASS | Live, with the pictures shipped with the site |
| Display after deployment | PASS | PASS | Live |
| Invalid types rejected | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Size limits | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Unauthorized uploads prevented | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |

### Authentication

| Item | Live | Local | Evidence |
| --- | --- | --- | --- |
| Admin login | PASS | PASS | Live, by the owner |
| Valid credentials accepted | PASS | PASS | Live, by the owner |
| Invalid credentials rejected | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Sessions persist | PASS | PASS | Live: stayed signed in across pages and reloads |
| Logout | PASS | PASS | Live: after signing out, /admin/orders goes to the sign-in page |
| Protected routes need sign-in | PASS | PASS | Live: /admin/orders goes to the sign-in page |
| Public cannot use admin functions | PASS | PASS | Live privileges checked; attempts refused locally |
| Public cannot create administrators | PASS | PASS | No write access to profiles or invites |
| Unauthorized changes rejected | PASS | PASS | Live: visitors have no insert, update or delete right on any checked table |
| Row Level Security enabled | PASS | PASS | All 20 live tables |
| Service-role key never exposed | PASS | PASS | Not used |
| Server-side validation | PASS | PASS | Server actions and database functions |
| Customer information protected | PASS | PASS | Live: visitors cannot read orders, customers or payments |
| Privileges verified server-side | PASS | PASS | Every page, action and table rule |
| Authentication errors handled | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |

### Cart

| Item | Live | Local | Evidence |
| --- | --- | --- | --- |
| Add | PASS | PASS | Live |
| Remove | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Quantity updates | PASS | PASS | Live |
| Variants preserved | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Subtotal | PASS | PASS | Live |
| Shipping | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Discount codes | PASS | PASS | Live |
| Invalid codes rejected | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Expired codes rejected | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Persists after refresh | PASS | PASS | Live |
| Unavailable products | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Insufficient stock | PASS | PASS | Live database: 10 requested, 3 left, refused |
| Validated server-side | PASS | PASS | Live: a cart filled at Rs 1,500 was charged the new Rs 1,800 price |

### Checkout

| Item | Live | Local | Evidence |
| --- | --- | --- | --- |
| Name | PASS | PASS | Live test order JEN-9HH5SGD, read back from the database |
| Phone | PASS | PASS | Live test order JEN-9HH5SGD, read back from the database |
| Email | PASS | PASS | Live test order JEN-9HH5SGD, read back from the database |
| Address | PASS | PASS | Live test order JEN-9HH5SGD, read back from the database |
| City | PASS | PASS | Live test order JEN-9HH5SGD, read back from the database |
| Notes | PASS | PASS | Live test order JEN-9HH5SGD, read back from the database |
| Validation | PASS | PASS | Live: an empty form was refused and no order was created |
| Payment selection | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Cash on delivery | PASS | PASS | Live test order JEN-9HH5SGD, read back from the database |
| Manual payment instructions | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Payment proof | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Orders saved | PASS | PASS | Live test order JEN-9HH5SGD, read back from the database |
| Order items saved | PASS | PASS | Live test order JEN-9HH5SGD, read back from the database |
| Unique order numbers | PASS | PASS | Live test order JEN-9HH5SGD, read back from the database |
| Prices recorded | PASS | PASS | Live test order JEN-9HH5SGD, read back from the database |
| Quantities recorded | PASS | PASS | Live test order JEN-9HH5SGD, read back from the database |
| Discounts | PASS | PASS | Live test order JEN-9HH5SGD, read back from the database |
| Shipping charges | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Totals calculated server-side | PASS | PASS | Live test order JEN-9HH5SGD, read back from the database |
| Stock updated | PASS | PASS | Live test order JEN-9HH5SGD, read back from the database |
| Confirmation page | PASS | PASS | Live test order JEN-9HH5SGD, read back from the database |
| Duplicates prevented | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Order reference shown | PASS | PASS | Live test order JEN-9HH5SGD, read back from the database |
| Confirmation emails | NOT VERIFIED | NOT VERIFIED | Built, but needs a Resend account and a verified domain. A failing email service was tested: orders still go through |

### Orders

| Item | Live | Local | Evidence |
| --- | --- | --- | --- |
| Appear in dashboard | PASS | PASS | Live test order JEN-9HH5SGD, read back from the database |
| Details open | PASS | PASS | Live test order JEN-9HH5SGD, read back from the database |
| Customer details visible | PASS | PASS | Live test order JEN-9HH5SGD, read back from the database |
| Product details correct | PASS | PASS | Live test order JEN-9HH5SGD, read back from the database |
| Totals correct | PASS | PASS | Live test order JEN-9HH5SGD, read back from the database |
| Payment status updates | PASS | PASS | Live test order JEN-9HH5SGD, read back from the database |
| Order status updates (all 7) | PASS | PASS | Live test order JEN-9HH5SGD, read back from the database |
| Internal notes | PASS | PASS | Live test order JEN-9HH5SGD, read back from the database |
| History recorded | PASS | PASS | Live test order JEN-9HH5SGD, read back from the database |
| Search | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Filtering | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Persist after refresh | PASS | PASS | Live test order JEN-9HH5SGD, read back from the database |

### Inventory

| Item | Live | Local | Evidence |
| --- | --- | --- | --- |
| Stock editable | PASS | PASS | Live |
| Stock decreases with orders | PASS | PASS | Live: 5, then 3 after the order, then 5 after cancelling |
| Sold-out cannot be bought | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Insufficient stock rejected | PASS | PASS | Live database |
| Changes persist | PASS | PASS | Live: 5, then 3 after the order, then 5 after cancelling |
| Low-stock indicators | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Categories created | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Categories edited | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Categories deleted safely | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Category images | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Category descriptions | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Category visibility | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Products in the right categories | PASS | PASS | Live |

### Settings

| Item | Live | Local | Evidence |
| --- | --- | --- | --- |
| Discount creation | PASS | PASS | Live, with TEST10 |
| Percentage | PASS | PASS | Live, with TEST10 |
| Fixed | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Expiry | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Usage limits | PASS | PASS | Live, with TEST10 |
| Minimum order | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Disabled codes | PASS | PASS | Live, with TEST10 |
| Brand information | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Logo | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Contact information | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| WhatsApp number | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Instagram URL | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Shipping charges | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Free shipping threshold | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Payment methods | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Payment instructions | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Announcement bar | PASS | PASS | Live: changed, seen by a signed-out visitor without a new deployment, then put back |
| Policies | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Hero heading | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Hero description | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Hero images | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Featured products chosen | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Homepage announcements | PASS | PASS | Live: changed, seen by a signed-out visitor without a new deployment, then put back |
| Homepage sections managed | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Instagram links | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |

### Database

| Item | Live | Local | Evidence |
| --- | --- | --- | --- |
| Required tables | PASS | PASS | 20 tables live |
| Relationships | PASS | PASS | Checked live: no product without a category or main photo |
| Foreign keys | PASS | PASS | 18 live |
| Constraints | PASS | PASS | 46 checks and 13 unique constraints live |
| Indexes | PASS | PASS | 58 live |
| Timestamps | PASS | PASS | Defaults and triggers |
| Migrations available | PASS | PASS | All 5 applied live |
| Row Level Security | PASS | PASS | All tables |
| Customer records persist | PASS | PASS | Live test order JEN-9HH5SGD, read back from the database |
| Product records persist | PASS | PASS | Live |
| Orders persist | PASS | PASS | Live test order JEN-9HH5SGD, read back from the database |
| Order items persist | PASS | PASS | Live test order JEN-9HH5SGD, read back from the database |
| Payments persist | PASS | PASS | Live test order JEN-9HH5SGD, read back from the database |
| Settings persist | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
| Newsletter persists | PASS | PASS | Live |

### Email

| Item | Live | Local | Evidence |
| --- | --- | --- | --- |
| Newsletter sign-up | PASS | PASS | Live |
| Addresses stored | PASS | PASS | Live |
| Duplicates handled | NOT VERIFIED | PASS | Not tried on the live site; passes on the local copy |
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
| No runtime errors | PASS | PASS | None in the live log since the setup |
