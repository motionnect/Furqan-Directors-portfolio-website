-- =====================================================================
--  Mohammad Furqan: portfolio database setup
--  Run this ONCE in Supabase: SQL Editor -> New query -> paste -> Run.
--
--  BEFORE RUNNING: replace  'owner@example.com'  (one place, near the top)
--  with the exact email of the admin account you created.
-- =====================================================================

-- ---------- 1. Who is the owner? ----------
-- Every write rule below calls this function. Change the email here only.
create or replace function public.is_owner()
returns boolean
language sql
stable
as $$
  select coalesce(lower(auth.jwt() ->> 'email') = lower('77furqanmohammad22@gmail.com'), false);
$$;

-- ---------- 2. Tables ----------
create table if not exists public.films (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  year        text,
  role        text,
  logline     text,
  description text,
  video_url   text,
  poster_url  text,
  stills      text[] not null default '{}',
  festivals   text,
  sort_order  int  not null default 0,
  published   boolean not null default false,
  created_at  timestamptz not null default now()
);

create table if not exists public.scripts (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  genre       text,
  status      text,
  logline     text,
  excerpt     text,
  sort_order  int  not null default 0,
  published   boolean not null default false,
  created_at  timestamptz not null default now()
);

create table if not exists public.frames (
  id          uuid primary key default gen_random_uuid(),
  image_url   text not null,
  caption     text,
  location    text,
  sort_order  int  not null default 0,
  published   boolean not null default false,
  created_at  timestamptz not null default now()
);

create table if not exists public.site_settings (
  key   text primary key,
  value text
);

-- ---------- 3. Row Level Security ----------
-- Visitors: may read PUBLISHED items only.   Owner: may do everything.
alter table public.films         enable row level security;
alter table public.scripts       enable row level security;
alter table public.frames        enable row level security;
alter table public.site_settings enable row level security;

do $$
declare t text;
begin
  foreach t in array array['films', 'scripts', 'frames'] loop
    execute format('drop policy if exists "public read published" on public.%I', t);
    execute format('drop policy if exists "owner full access" on public.%I', t);
    execute format(
      'create policy "public read published" on public.%I for select to anon, authenticated using (published = true)', t);
    execute format(
      'create policy "owner full access" on public.%I for all to authenticated using (public.is_owner()) with check (public.is_owner())', t);
  end loop;
end $$;

drop policy if exists "public read settings" on public.site_settings;
drop policy if exists "owner full access"    on public.site_settings;
create policy "public read settings" on public.site_settings
  for select to anon, authenticated using (true);
create policy "owner full access" on public.site_settings
  for all to authenticated using (public.is_owner()) with check (public.is_owner());

-- ---------- 4. Image storage ----------
-- Public bucket: anyone can VIEW an image link. Only the owner can upload / change / delete.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 10485760,
        array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "media owner select" on storage.objects;
drop policy if exists "media owner insert" on storage.objects;
drop policy if exists "media owner update" on storage.objects;
drop policy if exists "media owner delete" on storage.objects;

create policy "media owner select" on storage.objects
  for select to authenticated using (bucket_id = 'media' and public.is_owner());
create policy "media owner insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'media' and public.is_owner());
create policy "media owner update" on storage.objects
  for update to authenticated using (bucket_id = 'media' and public.is_owner());
create policy "media owner delete" on storage.objects
  for delete to authenticated using (bucket_id = 'media' and public.is_owner());

-- ---------- 5. Starter text (you can edit all of this from the admin panel) ----------
insert into public.site_settings (key, value) values
  ('hero_eyebrow',      'Director · Filmmaker'),
  ('hero_tagline',      'Quiet, human stories told with a restless camera.'),
  ('about_statement',   E'I make films about the spaces between people: the things left unsaid, and the places that remember us.\n\nThis site is my open notebook. Finished films, scripts in development, and frames I find along the way.'),
  ('about_influences',  ''),
  ('about_portrait_url',''),
  ('contact_email',     ''),
  ('contact_available', 'Short films, music videos and collaborations'),
  ('social_instagram',  ''),
  ('social_youtube',    ''),
  ('social_vimeo',      ''),
  ('social_x',          ''),
  ('social_linkedin',   '')
on conflict (key) do nothing;
