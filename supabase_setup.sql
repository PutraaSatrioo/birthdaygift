-- =============================================================================
-- Birthday Gift (Fredericha Imanuella / Nuel) — Supabase Setup SQL
-- Project: ymxclyktthufjgourztt (https://ymxclyktthufjgourztt.supabase.co)
-- Run this entire script ONCE in Supabase Dashboard -> SQL Editor -> New Query.
-- Safe to re-run (fully idempotent).
-- =============================================================================

-- 1. Enable UUID generator extension if not already enabled
create extension if not exists pgcrypto;

-- 2. Create birthday_wishes table
create table if not exists public.birthday_wishes (
  id uuid primary key default gen_random_uuid(),
  recipient_name text not null default 'Fredericha Imanuella',
  sender_name text not null default 'Putra',
  wish_text text not null,
  photo_url text,
  drive_file_id text,
  created_at timestamptz not null default now()
);

-- Index for fast reverse-chronological loading
create index if not exists idx_birthday_wishes_created_at_desc
  on public.birthday_wishes (created_at desc);

-- 3. Enable Row Level Security (RLS) on birthday_wishes
alter table public.birthday_wishes enable row level security;

-- Grant table privileges to static-site API roles (publishable / anon key)
grant usage on schema public to anon, authenticated;
grant select, insert on table public.birthday_wishes to anon, authenticated;

-- Allow static site visitors (anon & authenticated) to read wishes
drop policy if exists "birthday_wishes_public_select" on public.birthday_wishes;
create policy "birthday_wishes_public_select"
  on public.birthday_wishes
  for select
  to anon, authenticated
  using (true);

-- Allow static site visitors (anon & authenticated) to submit a new wish
drop policy if exists "birthday_wishes_public_insert" on public.birthday_wishes;
create policy "birthday_wishes_public_insert"
  on public.birthday_wishes
  for insert
  to anon, authenticated
  with check (
    char_length(trim(coalesce(wish_text, ''))) > 0
    and char_length(wish_text) <= 4000
  );

-- 4. Public Storage bucket `wishes` (automatic backup if Google Drive upload is unavailable)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'wishes',
  'wishes',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Storage RLS policies for bucket `wishes`
drop policy if exists "wishes_storage_public_select" on storage.objects;
create policy "wishes_storage_public_select"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'wishes');

drop policy if exists "wishes_storage_public_insert" on storage.objects;
create policy "wishes_storage_public_insert"
  on storage.objects
  for insert
  to anon, authenticated
  with check (bucket_id = 'wishes');

-- 5. Quick verification query
select
  'birthday_wishes table ready' as status,
  count(*) as total_wishes
from public.birthday_wishes;
