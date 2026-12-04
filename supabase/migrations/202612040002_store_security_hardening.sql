-- O'Sullivan Store: security hardening and auth profile lifecycle
-- Apply after 202612040001_store_schema.sql.

-- Customer profiles: own profile, or all profiles for a trusted administrator.
drop policy if exists "Customers read own profile" on public.profiles;
drop policy if exists "Admins read profiles" on public.profiles;
create policy "Customers and admins read profiles" on public.profiles
  for select to authenticated using (
    (select auth.uid()) = id
    or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

-- Order creation and item insertion must happen through a trusted server-side
-- checkout function, never directly from the browser.
drop policy if exists "Customers create own orders" on public.orders;
drop policy if exists "Insert items into own orders" on public.order_items;
revoke insert, update on public.orders from authenticated;
revoke insert, update on public.order_items from authenticated;
grant select on public.orders to authenticated;
grant select on public.order_items to authenticated;

-- Create a profile automatically when a new Auth user is created.
create or replace function public.handle_new_store_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_store_auth_user_created on auth.users;
create trigger on_store_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_store_user();

-- Keep updated_at consistent for mutable records.
create or replace function public.set_store_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at before update on public.profiles
  for each row execute function public.set_store_updated_at();

drop trigger if exists set_products_updated_at on public.products;
create trigger set_products_updated_at before update on public.products
  for each row execute function public.set_store_updated_at();

drop trigger if exists set_orders_updated_at on public.orders;
create trigger set_orders_updated_at before update on public.orders
  for each row execute function public.set_store_updated_at();

-- Trigger functions are not callable as ordinary API functions.
revoke all on function public.handle_new_store_user() from public, anon, authenticated;
revoke all on function public.set_store_updated_at() from public, anon, authenticated;
