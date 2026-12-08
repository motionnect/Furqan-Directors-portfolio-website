-- =====================================================================
--  Virtual Photography: database setup
--  Run this ONCE in Supabase: SQL Editor -> New query -> paste -> Run.
--
--  It needs the main setup.sql to have been run first (it uses the
--  public.is_owner() function created there). Safe to run again.
--  If Supabase shows a "Potential issue detected" warning, that is the
--  normal "drop policy" warning. Click Run query.
-- =====================================================================

-- ---------- 1. Tables ----------
create table if not exists public.vp_games (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  platforms   text,                 -- e.g. 'PS5, PS4'
  cover_url   text,                 -- tile on the home screen
  banner_url  text,                 -- wide image on the game page
  sort_order  int  not null default 0,
  published   boolean not null default false,
  created_at  timestamptz not null default now()
);

create table if not exists public.vp_shots (
  id          uuid primary key default gen_random_uuid(),
  game_id     uuid not null references public.vp_games(id) on delete cascade,
  image_url   text not null,
  width       int,                  -- used to lay out the feed without jumping
  height      int,
  featured    boolean not null default false,
  sort_order  int  not null default 0,
  published   boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists vp_shots_game_idx on public.vp_shots (game_id);

create table if not exists public.vp_collections (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  shot_ids    uuid[] not null default '{}',
  sort_order  int  not null default 0,
  published   boolean not null default false,
  created_at  timestamptz not null default now()
);

-- ---------- 2. Permissions ----------
-- Lets the website reach the tables. The rules in step 3 still decide who can do what.
grant usage on schema public to anon, authenticated;
grant select on public.vp_games, public.vp_shots, public.vp_collections to anon;
grant select, insert, update, delete
  on public.vp_games, public.vp_shots, public.vp_collections to authenticated;

-- ---------- 3. Row Level Security ----------
-- Visitors: may read PUBLISHED items only.   Owner: may do everything.
alter table public.vp_games       enable row level security;
alter table public.vp_shots       enable row level security;
alter table public.vp_collections enable row level security;

do $$
declare t text;
begin
  foreach t in array array['vp_games', 'vp_shots', 'vp_collections'] loop
    execute format('drop policy if exists "public read published" on public.%I', t);
    execute format('drop policy if exists "owner full access" on public.%I', t);
    execute format(
      'create policy "public read published" on public.%I for select to anon, authenticated using (published = true)', t);
    execute format(
      'create policy "owner full access" on public.%I for all to authenticated using (public.is_owner()) with check (public.is_owner())', t);
  end loop;
end $$;

-- ---------- 4. Starter text (editable from the admin panel) ----------
insert into public.site_settings (key, value) values
  ('vp_hero_text',      'Shots captured inside PS5 and PS4 games. View only: scroll, open a shot, and look closely.'),
  ('vp_hero_image_url', ''),
  ('vp_teaser_title',   'Step inside the game worlds'),
  ('vp_teaser_text',    'Photo mode shots from the games I love, in a gallery of their own.')
on conflict (key) do nothing;
