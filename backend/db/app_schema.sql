-- The tables the app uses today (server.js + api.js). Based on feature/neon-db.
-- Users and passwords are NOT stored here: Neon Auth keeps them in neon_auth."user" / "account",
-- in the same database. leads.client_user_id points at the signed-in user who sent the request.
-- Safe to run more than once. Applied to the TATOOA project (production branch).
-- db/migrations/ holds Shiri's fuller draft schema, which the app does not use yet.

create table if not exists public.artists (
  id         text primary key,
  name       text not null,
  studio     text not null,
  city       text not null,
  is_demo    boolean not null default true
);

create table if not exists public.leads (
  id              text primary key,
  created_at      timestamptz not null default now(),
  client_user_id  uuid not null references neon_auth."user" (id) on delete cascade,
  artist_id       text not null references public.artists (id),
  status          text not null default 'new'
                  check (status in ('new', 'countered', 'approved', 'booked', 'declined')),
  client_name     text not null,
  client_phone    text not null,
  client_city     text,
  client_dates    text,
  client_notes    text,
  details         jsonb not null default '{}',
  estimate        jsonb,
  quote           integer,
  counter         jsonb,
  sim             text,
  stencil         text,
  health_sent     boolean not null default false,
  aftercare_sent  boolean not null default false
);

create index if not exists leads_user_created on public.leads (client_user_id, created_at desc);

-- The 10 demo artists from app.js (ARTISTS). Made-up demo data, not real artists.
insert into public.artists (id, name, studio, city) values
  ('a1', 'נועה ל.', 'סטודיו קו דק', 'תל אביב'),
  ('a2', 'עידו ב.', 'Black Ink', 'רמת גן'),
  ('a3', 'מאיה ש.', 'Realism Lab', 'חיפה'),
  ('a4', 'אורי כ.', 'Color Room', 'באר שבע'),
  ('a5', 'דנה ר.', 'Geometry Studio', 'ירושלים'),
  ('a6', 'תמר ג.', 'סטודיו גבעול', 'הרצליה'),
  ('a7', 'יואב מ.', 'Small Marks', 'נתניה'),
  ('a8', 'ליאור א.', 'Dark Wings', 'אשדוד'),
  ('a9', 'רוני ד.', 'Feather Realism', 'חולון'),
  ('a10', 'שירה פ.', 'Deep Color', 'אילת')
on conflict (id) do nothing;
