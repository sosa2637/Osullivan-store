-- O'Sullivan Store: initial commerce schema
-- Run in the SQL Editor of the dedicated Supabase project after creating it.
-- Admin access is granted only through auth.users.raw_app_meta_data.role = 'admin'.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text not null default '',
  category text not null,
  price numeric(12,2) not null check (price >= 0),
  compare_at_price numeric(12,2) check (compare_at_price is null or compare_at_price >= price),
  image_url text,
  stock integer not null default 0 check (stock >= 0),
  is_active boolean not null default true,
  is_featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  status text not null default 'pending'
    check (status in ('pending','confirmed','processing','shipped','delivered','cancelled','refunded')),
  currency text not null default 'USD',
  subtotal numeric(12,2) not null check (subtotal >= 0),
  shipping_amount numeric(12,2) not null default 0 check (shipping_amount >= 0),
  total numeric(12,2) not null check (total >= 0),
  shipping_name text not null,
  shipping_email text not null,
  shipping_phone text,
  shipping_address jsonb not null default '{}'::jsonb,
  payment_status text not null default 'unpaid'
    check (payment_status in ('unpaid','pending','paid','failed','refunded')),
  payment_reference text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  unit_price numeric(12,2) not null check (unit_price >= 0),
  quantity integer not null check (quantity > 0),
  line_total numeric(12,2) not null check (line_total >= 0)
);

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- Profiles: customers can only read and update their own profile.
create policy "Customers read own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "Customers insert own profile" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
create policy "Customers update own profile" on public.profiles
  for update to authenticated using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Products: public catalogue is read-only; admins manage inventory.
create policy "Public read active products" on public.products
  for select to anon, authenticated using (is_active = true or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins insert products" on public.products
  for insert to authenticated with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins update products" on public.products
  for update to authenticated using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins delete products" on public.products
  for delete to authenticated using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- Customers can only access their own orders. Admins can manage all orders.
create policy "Customers and admins read orders" on public.orders
  for select to authenticated using (
    user_id = (select auth.uid()) or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );
create policy "Customers create own orders" on public.orders
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Admins update orders" on public.orders
  for update to authenticated using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "Read items from own orders or admin" on public.order_items
  for select to authenticated using (
    exists (
      select 1 from public.orders o
      where o.id = order_id
        and (o.user_id = (select auth.uid()) or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
    )
  );
create policy "Insert items into own orders" on public.order_items
  for insert to authenticated with check (
    exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid()))
  );
create policy "Admins update order items" on public.order_items
  for update to authenticated using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- Explicit Data API grants: required for projects created under the 2026 exposure defaults.
grant usage on schema public to anon, authenticated;
grant select on public.products to anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update on public.orders to authenticated;
grant select, insert, update on public.order_items to authenticated;
grant insert, update, delete on public.products to authenticated;
