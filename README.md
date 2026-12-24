# Jenaya store

The online shop and private dashboard for Jenaya, a handmade crochet brand from Pakistan.

Live site: https://jenaya-store.vercel.app

- **Shop**: homepage, catalogue with search and filters, product pages, cart, checkout, order tracking, policies
- **Dashboard** at `/admin`: products and photos, stock, orders, payment receipts, customers, discounts, homepage, pages, settings, team
- **Built with** Next.js 16, TypeScript, Tailwind CSS 4, Supabase (Postgres, Auth, Storage), hosted on Vercel

Running the shop day to day needs no code. See [docs/OWNER-GUIDE.md](docs/OWNER-GUIDE.md).

## Run it on your computer

You need Node.js 20.9 or newer.

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # http://localhost:3000
```

| Variable | Needed | What it is |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase, Project Settings, API |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | The publishable key from the same page. Safe in the browser |
| `NEXT_PUBLIC_SITE_URL` | Yes in production | The public address, without a slash at the end |
| `RESEND_API_KEY`, `EMAIL_FROM` | No | Turns on order emails through [Resend](https://resend.com). `EMAIL_FROM` must use a domain verified there |

The app never uses the Supabase service-role key. Do not add it.

## Database

Everything is in `supabase/migrations`, applied in file name order:

1. `schema`: tables, constraints, indexes, stock triggers
2. `security`: Row Level Security and grants on every table
3. `functions`: pricing, ordering, tracking, admin invites, reports
4. `storage`: the `media` and `payment-proofs` buckets and their rules
5. `starting_content`: settings, homepage words, categories, the first pieces, draft policies

For a new Supabase project, paste each file into the SQL editor in order, or run:

```bash
npx supabase link --project-ref YOUR_REF
npx supabase db push
```

The live project was set up through the Supabase connector, so its migration history uses other version numbers. Make changes as new files, and run `npx supabase migration list` before the first `db push` there.

**Finishing the live project:** `supabase/finish-live-setup.sql` holds migrations 3 and 4 plus a one-time owner code, for pasting into the Supabase SQL editor in one go. It is generated from the migrations and safe to run again.

### How the rules work

- Money is integer paisa. There is no floating-point money anywhere.
- The browser sends only product ids and quantities. `place_order` locks the products, works out prices, discounts, delivery and stock itself, and refuses if the total differs from what the customer saw.
- Each checkout has one key, so double clicks and retries cannot create two orders.
- Customers can never mark a payment as paid. A receipt moves it to "submitted", and only an administrator can move it on.
- Cancelling an order returns its stock.
- Visitors can read published content only. They write only through the database functions.
- The admin session is an httpOnly cookie. Every admin page and action checks the role, and Row Level Security checks it again.

## The first administrator

There is no public sign-up. An account becomes an administrator only with a one-time setup code.

1. In Supabase, open **Authentication, Sign In / Providers, Email** and turn off **Confirm email**. Supabase's built-in mailer only writes to members of your Supabase team, so other addresses would be refused. This is safe here: an account without a setup code can do nothing.
2. In the SQL editor, make an owner code. Replace the words in quotes with your own long random text:

   ```sql
   insert into public.admin_invites (code_hash, label, role, expires_at)
   values (encode(sha256('your-long-random-code'), 'hex'), 'Shop owner', 'owner', now() + interval '7 days');
   ```
3. Open `/admin/setup`, enter the code, and choose an email and password.

After that, the owner gives other people access from **Settings, People with access**.

**Forgotten password**: the sign-in page has a reset link. For it to work, in Supabase open **Authentication, URL Configuration** and set the Site URL to the live address, with `https://your-address/admin/reset/callback` as a redirect URL. Supabase's own mailer only reaches members of your Supabase team, so for anyone else also add your own email sender under **Authentication, Emails, SMTP Settings**. Until then, set a new password from Authentication, Users.

## Testing

`tests/shop.spec.ts` and `tests/z-audit.spec.ts` walk through the whole shop in a real browser: setup, products, photos, checkout, receipts, order handling, discounts, permissions and phones. It writes data, so it refuses any database that is not local.

```bash
npx supabase start            # local Supabase, needs Docker
npx supabase db reset
# add an owner code to the local database as shown above, using 'local-owner-code'
npm run build && npm start
TEST_SUPABASE_KEY=your-local-publishable-key npm run test:e2e
```

Also: `npm run typecheck` and `npm run lint`.

## Changing and deploying the site

Vercel builds every push. `main` is the live site; other branches get their own preview address.

```bash
git checkout -b my-change
# edit, then
npm run typecheck && npm run lint && npm run build
git commit -am "What changed" && git push -u origin my-change
```

Open a pull request, look at the preview, then merge to `main`. To undo a release, open Vercel, Deployments, pick the last good one and choose **Promote to production**.

Apply a new database migration before merging code that needs it.

## Where things are

```
app/(store)      the shop
app/admin        the dashboard
components       store, admin and shared UI
lib/actions      everything that writes data
lib/data.ts      everything the shop reads (cached, refreshed on every save)
proxy.ts         guards /admin
supabase         database migrations
public/assets    logo, cut-outs, photos
```

The pictures in `public/assets` were prepared from a screen recording of Jenaya's Instagram page. Replace them with original photos from the dashboard when you can.
