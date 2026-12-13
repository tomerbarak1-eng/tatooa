-- TATOOA database schema for Neon Postgres (project "tatooa", region Frankfurt).
-- The tables mirror the lead object that app.js saves in localStorage today
-- (Store, key tatooa.leads.v1). server.js saves the leads here when DATABASE_URL is set.
-- Safe to run more than once: npm run db:setup

create table if not exists artists (
  id         text primary key,
  name       text not null,
  studio     text not null,
  city       text not null,
  styles     text[] not null default '{}',
  rating     numeric(2,1),
  reviews    integer not null default 0,
  factor     numeric(4,2) not null default 1,
  min_price  integer not null,
  cover_up   boolean not null default false,
  portfolio  text[] not null default '{}',
  is_demo    boolean not null default true
);

create table if not exists leads (
  id              text primary key,
  created_at      timestamptz not null default now(),
  artist_id       text not null references artists (id),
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

comment on column leads.sim is 'Watermarked JPEG snapshot of the simulation (data URL).';
comment on column leads.stencil is 'Clean PNG stencil (data URL). Show it only once status = booked (deposit cleared).';

create index if not exists leads_artist_created on leads (artist_id, created_at desc);
