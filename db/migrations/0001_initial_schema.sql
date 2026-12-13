-- 0001: MVP schema for TATOOA (Neon Postgres 18), aligned with PRD.md section 4-5:
-- simulation -> price estimate -> lead (quote request) to artists.
-- Calendar/CRM and in-app deposit clearing are OUT of the MVP, so no appointment table.
-- Shapes mirror the prototype in app.js (lead fields, statuses, pricing table).
-- Users live in neon_auth."user" (uuid ids). Clients may be anonymous (name + phone), so
-- lead.client_user_id is optional. Money is stored in cents (ILS agorot), never floats.
-- Applied and tested on a throwaway Neon branch; not yet applied to production. Review before running.

CREATE TYPE public.lead_status AS ENUM ('new', 'countered', 'approved', 'booked', 'declined');
CREATE TYPE public.lead_asset_kind AS ENUM ('simulation', 'stencil');

CREATE TABLE public.studio (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name       text NOT NULL,
  city       text,
  address    text,
  phone      text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.style (
  slug    text PRIMARY KEY,
  name_he text NOT NULL
);

CREATE TABLE public.placement (
  slug       text PRIMARY KEY,
  name_he    text NOT NULL,
  default_cm numeric(5,1) NOT NULL CHECK (default_cm > 0)
);

CREATE TABLE public.artist (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid UNIQUE REFERENCES neon_auth."user"(id) ON DELETE SET NULL,
  studio_id       uuid REFERENCES public.studio(id) ON DELETE SET NULL,
  display_name    text NOT NULL,
  city            text,
  price_factor    numeric(4,2) NOT NULL DEFAULT 1 CHECK (price_factor > 0),
  min_price_cents integer NOT NULL DEFAULT 0 CHECK (min_price_cents >= 0),
  does_cover_up   boolean NOT NULL DEFAULT false,
  is_verified     boolean NOT NULL DEFAULT false,
  is_active       boolean NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX artist_studio_idx ON public.artist(studio_id);

CREATE TABLE public.artist_style (
  artist_id  uuid NOT NULL REFERENCES public.artist(id) ON DELETE CASCADE,
  style_slug text NOT NULL REFERENCES public.style(slug) ON DELETE CASCADE,
  PRIMARY KEY (artist_id, style_slug)
);
CREATE INDEX artist_style_style_idx ON public.artist_style(style_slug);

-- Pricing engine parameters (the prototype's PRICING table). Monetary kinds
-- (base, minimum, per_cm2) are in ILS; the rest are unitless multipliers.
CREATE TABLE public.pricing_param (
  kind  text NOT NULL CHECK (kind IN ('base','minimum','coverage','spread_low','spread_high',
                                      'per_cm2','placement','complexity','color','cover_up','deposit')),
  key   text NOT NULL DEFAULT '',
  value numeric NOT NULL,
  note  text,
  PRIMARY KEY (kind, key)
);

-- Raw price observations: the ~50-artist survey now, ML training data later (PRD section 6).
CREATE TABLE public.price_sample (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  artist_id      uuid REFERENCES public.artist(id) ON DELETE SET NULL,
  style_slug     text NOT NULL REFERENCES public.style(slug),
  placement_slug text NOT NULL REFERENCES public.placement(slug),
  size_cm2       numeric(7,1) NOT NULL CHECK (size_cm2 > 0),
  is_color       boolean NOT NULL DEFAULT false,
  is_cover_up    boolean NOT NULL DEFAULT false,
  price_cents    integer NOT NULL CHECK (price_cents > 0),
  source         text NOT NULL DEFAULT 'survey',
  collected_at   date NOT NULL DEFAULT current_date
);

CREATE TABLE public.lead (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  artist_id           uuid NOT NULL REFERENCES public.artist(id),
  client_user_id      uuid REFERENCES neon_auth."user"(id) ON DELETE SET NULL,
  client_name         text NOT NULL,
  client_phone        text NOT NULL,
  client_city         text,
  preferred_dates     text,
  notes               text,
  style_slug          text NOT NULL REFERENCES public.style(slug),
  placement_slug      text NOT NULL REFERENCES public.placement(slug),
  size_cm             numeric(5,1) NOT NULL CHECK (size_cm > 0),
  complexity          smallint NOT NULL DEFAULT 2 CHECK (complexity BETWEEN 1 AND 3),
  is_color            boolean NOT NULL DEFAULT false,
  is_cover_up         boolean NOT NULL DEFAULT false,
  skin_tone           smallint CHECK (skin_tone BETWEEN 0 AND 3),
  estimate_low_cents  integer NOT NULL CHECK (estimate_low_cents >= 0),
  estimate_high_cents integer NOT NULL CHECK (estimate_high_cents >= 0),
  quote_cents         integer NOT NULL CHECK (quote_cents >= 0),
  deposit_cents       integer NOT NULL CHECK (deposit_cents >= 0),
  counter_price_cents integer CHECK (counter_price_cents >= 0),
  counter_date        text,
  status              public.lead_status NOT NULL DEFAULT 'new',
  consented_terms_at  timestamptz NOT NULL,
  confirmed_adult_at  timestamptz NOT NULL,
  health_form_sent_at timestamptz,
  aftercare_sent_at   timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  CHECK (estimate_high_cents >= estimate_low_cents),
  CHECK (deposit_cents <= quote_cents),
  CHECK (status <> 'countered' OR counter_price_cents IS NOT NULL)
);
CREATE INDEX lead_artist_status_idx ON public.lead(artist_id, status, created_at DESC);
CREATE INDEX lead_client_user_idx ON public.lead(client_user_id);

-- Simulation preview and clean stencil images. Store a URL (object storage), not base64.
CREATE TABLE public.lead_asset (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id    uuid NOT NULL REFERENCES public.lead(id) ON DELETE CASCADE,
  kind       public.lead_asset_kind NOT NULL,
  url        text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (lead_id, kind)
);

CREATE FUNCTION public.set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END $$;

CREATE TRIGGER lead_set_updated_at
  BEFORE UPDATE ON public.lead
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
