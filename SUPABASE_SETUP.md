# O'Sullivan Store — backend setup

## Required environment variables

Set these in the local `.env` file and in the existing Vercel project's Preview environment:

- `REACT_APP_SUPABASE_URL`
- `REACT_APP_SUPABASE_ANON_KEY` (publishable/anon key only)

Never expose a Supabase service-role or secret key in this React application.

## Database

1. Create a dedicated Supabase project for O'Sullivan Store. Do not reuse the Supabase project for another website.
2. Open the Supabase SQL Editor and run the migrations in order:
   - `supabase/migrations/202612040001_store_schema.sql`
   - `supabase/migrations/202612040002_store_security_hardening.sql`
3. Enable Email/Password authentication in Supabase Auth.
4. Set the Auth Site URL to the Vercel Preview URL and add the production domain only when the production release is approved.
5. Add the two environment variables above to Vercel Preview and redeploy the Preview.
6. Create the first customer account at `/account`. In Supabase Dashboard, open **Authentication → Users**, select that user, and set trusted **app_metadata** to `{"role":"admin"}`. Do not use user-editable profile metadata for authorization. Sign out and back in so the admin claim appears in the JWT.
7. Open `/admin` in the Preview site to manage products and inventory. The public catalogue reads only active products from `public.products`; add products here before expecting the storefront to show items.

## Security model

- Public visitors can read active products only.
- Customers can read and update their own profile; administrators can read profiles for administration.
- Customers can read only their own orders. Admin product permissions depend on the trusted JWT `app_metadata.role` claim.
- RLS is enabled on every public table.
- Browser clients cannot insert or update orders or order items. Checkout must be implemented through a trusted server-side function that validates product prices and stock.
- Real payment processing must be completed server-side before accepting live orders. Never trust cart totals sent by the browser.
