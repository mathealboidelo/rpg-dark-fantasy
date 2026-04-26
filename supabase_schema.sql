-- ============================================================================
-- RPG Dark Fantasy — Schéma de base de données
-- À exécuter une seule fois dans le SQL Editor de Supabase
-- ============================================================================

-- =========================
-- Table profiles
-- =========================
-- Étend auth.users avec un username public et de la métadata.
-- 1 ligne par utilisateur authentifié.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null check (char_length(username) between 3 and 20),
  created_at timestamptz default now() not null
);

-- Trigger : à chaque inscription, créer automatiquement une ligne profile
-- avec le username passé dans raw_user_meta_data.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, username)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'username', 'user_' || substr(new.id::text, 1, 8))
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =========================
-- Table saves
-- =========================
-- Chaque utilisateur peut avoir 5 slots de sauvegarde.
-- Le contenu du jeu est stocké en JSONB (flexible, pas besoin de migrations
-- à chaque fois qu'on ajoute un champ au state du jeu).
create table public.saves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  slot smallint not null check (slot between 1 and 5),
  name text,                          -- nom de la sauvegarde donné par le joueur
  data jsonb not null,                -- contenu du jeu (characters, inventory, gold, ...)
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null,
  unique(user_id, slot)
);

-- Trigger pour mettre à jour updated_at automatiquement
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger touch_saves_updated_at
  before update on public.saves
  for each row execute function public.touch_updated_at();

-- =========================
-- Row Level Security (RLS)
-- =========================
-- Sans RLS, n'importe quel client pourrait lire/écrire toutes les saves.
-- On force le filtrage : un user ne voit que SES propres données.

-- Profiles
alter table public.profiles enable row level security;

create policy "users can read all profiles (usernames publics)"
  on public.profiles for select
  using (true);

create policy "users can insert their own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- Saves
alter table public.saves enable row level security;

create policy "users can read their own saves"
  on public.saves for select
  using (auth.uid() = user_id);

create policy "users can insert their own saves"
  on public.saves for insert
  with check (auth.uid() = user_id);

create policy "users can update their own saves"
  on public.saves for update
  using (auth.uid() = user_id);

create policy "users can delete their own saves"
  on public.saves for delete
  using (auth.uid() = user_id);

-- =========================
-- Index utile
-- =========================
create index saves_user_slot_idx on public.saves(user_id, slot);
