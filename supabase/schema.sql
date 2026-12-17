-- ============================================================
-- LeetMedia Supabase schema
-- Run this in Supabase Dashboard -> SQL Editor -> New query
-- ============================================================

-- Folders: flat (non-nested) named groupings, one set per kind
create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('video', 'music', 'image')),
  name text not null,
  created_at timestamptz not null default now()
);

create index if not exists folders_user_kind_idx on public.folders (user_id, kind);

alter table public.folders enable row level security;

create policy "folders_select_own" on public.folders
  for select using (auth.uid() = user_id);

create policy "folders_insert_own" on public.folders
  for insert with check (auth.uid() = user_id);

create policy "folders_update_own" on public.folders
  for update using (auth.uid() = user_id);

create policy "folders_delete_own" on public.folders
  for delete using (auth.uid() = user_id);


-- Media items: one row per video/music/image file stored in Storage
create table if not exists public.media_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('video', 'music', 'image')),
  folder_id uuid references public.folders(id) on delete set null,
  title text not null,
  storage_path text not null,       -- path inside the bucket
  bucket text not null,             -- videos | music | images
  mime_type text,
  size_bytes bigint,
  duration_seconds numeric,         -- for video/music
  -- fields below are populated for camera-captured images
  captured_lat double precision,
  captured_lng double precision,
  captured_accuracy_m double precision,
  captured_altitude double precision,
  device_make text,
  device_model text,
  extra_metadata jsonb,             -- anything else (orientation, ISO, etc.)
  created_at timestamptz not null default now()
);

create index if not exists media_items_user_kind_idx on public.media_items (user_id, kind);
create index if not exists media_items_folder_idx on public.media_items (folder_id);

-- Run this if media_items already exists from before folders were added:
-- alter table public.media_items add column if not exists folder_id uuid references public.folders(id) on delete set null;
-- create index if not exists media_items_folder_idx on public.media_items (folder_id);

alter table public.media_items enable row level security;

create policy "media_items_select_own" on public.media_items
  for select using (auth.uid() = user_id);

create policy "media_items_insert_own" on public.media_items
  for insert with check (auth.uid() = user_id);

create policy "media_items_update_own" on public.media_items
  for update using (auth.uid() = user_id);

create policy "media_items_delete_own" on public.media_items
  for delete using (auth.uid() = user_id);


-- Continuous location tracking log
create table if not exists public.location_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  lat double precision not null,
  lng double precision not null,
  accuracy_m double precision,
  altitude double precision,
  speed double precision,
  heading double precision,
  recorded_at timestamptz not null default now()
);

create index if not exists location_history_user_time_idx on public.location_history (user_id, recorded_at desc);

alter table public.location_history enable row level security;

create policy "location_history_select_own" on public.location_history
  for select using (auth.uid() = user_id);

create policy "location_history_insert_own" on public.location_history
  for insert with check (auth.uid() = user_id);

create policy "location_history_delete_own" on public.location_history
  for delete using (auth.uid() = user_id);


-- ============================================================
-- Storage buckets
-- Create these in Dashboard -> Storage -> New bucket (all PRIVATE, not public):
--   videos
--   music
--   images
--
-- Then add storage policies (Storage -> Policies) so each user can only
-- access files under a folder named after their own user id, e.g.
-- path convention used by the app: {user_id}/{uuid}-{filename}
-- ============================================================

create policy "videos_owner_rw"
on storage.objects for all
using (bucket_id = 'videos' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'videos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "music_owner_rw"
on storage.objects for all
using (bucket_id = 'music' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'music' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "images_owner_rw"
on storage.objects for all
using (bucket_id = 'images' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'images' and (storage.foldername(name))[1] = auth.uid()::text);
