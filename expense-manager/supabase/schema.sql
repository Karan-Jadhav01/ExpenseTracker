-- =============================================================
-- Finora — Supabase PostgreSQL schema, indexes and RLS policies
-- Run this entire file in Supabase Dashboard -> SQL Editor -> New query.
-- It is safe to run more than once.
-- =============================================================

create extension if not exists pgcrypto;

-- -------------------------------------------------------------
-- 1. Tables
-- -------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  phone_number text not null default '',
  date_of_birth date,
  gender text check (gender is null or gender in ('Male', 'Female', 'Other', 'Prefer not to say')),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 60),
  amount numeric(12, 2) not null check (amount > 0),
  category text not null default '',
  expense_date date not null,
  payment_method text not null default 'Other',
  description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.incomes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  source text not null check (char_length(source) between 1 and 60),
  amount numeric(12, 2) not null check (amount > 0),
  income_date date not null,
  description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 28),
  type text not null default 'Expense' check (type in ('Expense', 'Income')),
  -- Extra column used by the existing charts to colour category labels.
  color text not null default '#64748b',
  created_at timestamptz not null default now(),
  constraint categories_user_name_type_key unique (user_id, name, type)
);

/* create table if not exists skips existing tables, so upgrade an older
   profiles table here as well. Safe on a freshly created table. */
alter table public.profiles add column if not exists phone_number text not null default '';
alter table public.profiles add column if not exists date_of_birth date;
alter table public.profiles add column if not exists gender text;
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists updated_at timestamptz not null default now();

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_gender_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_gender_check
      check (gender is null or gender in ('Male', 'Female', 'Other', 'Prefer not to say'));
  end if;
end $$;

-- -------------------------------------------------------------
-- 2. Indexes for the logged-in user's most common queries
-- -------------------------------------------------------------
create index if not exists expenses_user_date_idx on public.expenses (user_id, expense_date desc);
create index if not exists expenses_user_category_idx on public.expenses (user_id, category);
create index if not exists incomes_user_date_idx on public.incomes (user_id, income_date desc);
create index if not exists categories_user_type_idx on public.categories (user_id, type);

-- -------------------------------------------------------------
-- 3. updated_at helper
-- -------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists expenses_set_updated_at on public.expenses;
create trigger expenses_set_updated_at
before update on public.expenses
for each row execute function public.set_updated_at();

drop trigger if exists incomes_set_updated_at on public.incomes;
create trigger incomes_set_updated_at
before update on public.incomes
for each row execute function public.set_updated_at();

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- -------------------------------------------------------------
-- 4. Automatically create a profile when a user signs up
-- -------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, created_at)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(coalesce(new.email, ''), '@', 1)),
    coalesce(new.email, ''),
    now()
  )
  on conflict (id) do update
    set full_name = excluded.full_name,
        email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- If you created users BEFORE running this script, backfill their profiles:
-- insert into public.profiles (id, full_name, email)
-- select id, coalesce(raw_user_meta_data ->> 'full_name', split_part(email, '@', 1)), email
-- from auth.users
-- on conflict (id) do nothing;

-- -------------------------------------------------------------
-- 5. Row Level Security
--    auth.uid() is the currently signed-in Supabase user.
--    Every policy restricts rows to that user's own user_id.
-- -------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.expenses enable row level security;
alter table public.incomes enable row level security;
alter table public.categories enable row level security;

-- Profiles
drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Users can delete their own profile" on public.profiles;
create policy "Users can delete their own profile"
  on public.profiles for delete
  using (auth.uid() = id);

-- Expenses
drop policy if exists "Users can view their own expenses" on public.expenses;
create policy "Users can view their own expenses"
  on public.expenses for select
  using (auth.uid() = user_id);

drop policy if exists "Users can add their own expenses" on public.expenses;
create policy "Users can add their own expenses"
  on public.expenses for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own expenses" on public.expenses;
create policy "Users can update their own expenses"
  on public.expenses for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own expenses" on public.expenses;
create policy "Users can delete their own expenses"
  on public.expenses for delete
  using (auth.uid() = user_id);

-- Incomes
drop policy if exists "Users can view their own incomes" on public.incomes;
create policy "Users can view their own incomes"
  on public.incomes for select
  using (auth.uid() = user_id);

drop policy if exists "Users can add their own incomes" on public.incomes;
create policy "Users can add their own incomes"
  on public.incomes for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own incomes" on public.incomes;
create policy "Users can update their own incomes"
  on public.incomes for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own incomes" on public.incomes;
create policy "Users can delete their own incomes"
  on public.incomes for delete
  using (auth.uid() = user_id);

-- Categories
drop policy if exists "Users can view their own categories" on public.categories;
create policy "Users can view their own categories"
  on public.categories for select
  using (auth.uid() = user_id);

drop policy if exists "Users can add their own categories" on public.categories;
create policy "Users can add their own categories"
  on public.categories for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own categories" on public.categories;
create policy "Users can update their own categories"
  on public.categories for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own categories" on public.categories;
create policy "Users can delete their own categories"
  on public.categories for delete
  using (auth.uid() = user_id);

-- -------------------------------------------------------------
-- 6. Avatar storage
--    Objects are stored as <auth.uid()>/<filename>. Files are
--    readable through a public bucket, but only their owner can
--    upload, replace or delete them.
-- -------------------------------------------------------------
do $$
begin
  if not exists (select 1 from storage.buckets where id = 'avatars') then
    insert into storage.buckets (id, name, public)
    values ('avatars', 'avatars', true);
  else
    update storage.buckets set public = true where id = 'avatars';
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'storage'
      and table_name = 'buckets'
      and column_name = 'file_size_limit'
  ) then
    update storage.buckets
      set file_size_limit = 2097152
      where id = 'avatars';
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'storage'
      and table_name = 'buckets'
      and column_name = 'allowed_mime_types'
  ) then
    update storage.buckets
      set allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
      where id = 'avatars';
  end if;
end $$;

drop policy if exists "Avatar images are publicly readable" on storage.objects;
create policy "Avatar images are publicly readable"
  on storage.objects for select to public
  using (bucket_id = 'avatars');

drop policy if exists "Users can upload their own avatar" on storage.objects;
create policy "Users can upload their own avatar"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can update their own avatar" on storage.objects;
create policy "Users can update their own avatar"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can delete their own avatar" on storage.objects;
create policy "Users can delete their own avatar"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- The anon (signed-out) role must never read financial tables.
revoke all on public.expenses, public.incomes, public.categories, public.profiles from anon;
grant select, insert, update, delete on public.expenses, public.incomes, public.categories, public.profiles to authenticated;

-- Refresh the REST schema cache after the DDL above.
notify pgrst, 'reload schema';

-- =============================================================
-- Done. Next steps:
-- 1. Copy your Project URL and anon/publishable key into js/config.js.
-- 2. Add your app URL to Supabase -> Authentication -> URL Configuration
--    (Site URL and Redirect URLs). Use the same URL for password resets.
-- 3. Never place a service_role key in frontend code.
-- =============================================================
