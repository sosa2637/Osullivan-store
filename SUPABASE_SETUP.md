# O'Sullivan Store — backend setup

## Required environment variables

Set these in the local `.env` file and in the existing Vercel project's Preview environment:

- `REACT_APP_SUPABASE_URL`
- `REACT_APP_SUPABASE_ANON_KEY` (publishable/anon key only)

Never expose a Supabase service-role or secret key in this React application.

## Database

1. Create a dedicated Supabase project for O'Sullivan Store. Do not reuse the Supabase project for another website.
2. Open the Supabase SQL Editor and run `supabase/migrations/202612040001_store_schema.sql`.
3. Enable Email/Password authentication in Supabase Auth.
4. Set the Auth Site URL to the Vercel preview URL and add the production domain later, when ready.
5. Assign the first administrator through Supabase Auth user app metadata: `role: admin`. Do not use user-editable profile metadata for authorization.
6. Add the two environment variables above to Vercel Preview and redeploy the preview.

## Security model

- Public visitors can read active products only.
- Customers can read/update their own profile and read only their own orders.
- Admin product and order permissions depend on the trusted JWT app metadata role.
- RLS is enabled on every public table.
- Real payment processing must be completed server-side (Edge Function or trusted backend) before accepting live orders. Never trust cart totals sent by the browser.
