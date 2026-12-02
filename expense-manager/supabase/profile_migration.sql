-- =============================================================
-- Finora — Profile fields and avatar storage migration
--
-- Run this in Supabase Dashboard -> SQL Editor -> New query if your
-- project was created with the original schema.sql. It is safe to
-- run more than once. Fresh installs only need schema.sql, which now
-- includes the same changes.
-- =============================================================

-- -------------------------------------------------------------
-- 1. New profile columns
-- -------------------------------------------------------------
alter table public.profiles add column if not exists phone_number text not null default '';
alter table public.profiles add column if not exists date_of_birth date;
alter table public.profiles add column if not exists gender text;
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists updated_at timestamptz not null default now();

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_gender_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_gender_check
      check (gender is null or gender in ('Male', 'Female', 'Other', 'Prefer not to say'));
  end if;
end $$;

-- -------------------------------------------------------------
-- 2. Keep updated_at in sync when a profile changes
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

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- -------------------------------------------------------------
-- 3. Public avatars bucket (2 MB, common image formats only)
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

-- -------------------------------------------------------------
-- 4. Storage object policies
--    Objects are stored as <auth.uid()>/<filename>, so a user can
--    only write to (or remove) their own folder.
-- -------------------------------------------------------------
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

-- Table grants were already set by schema.sql; repeat them so this
-- migration also works on a project where only profiles was created.
grant select, insert, update, delete on public.profiles to authenticated;

-- Refresh the REST schema cache so the new columns are visible immediately.
notify pgrst, 'reload schema';

-- =============================================================
-- Done. The app stores avatar URLs in profiles.avatar_url and
-- serves the files from the public "avatars" Storage bucket.
-- =============================================================
