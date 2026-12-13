-- 0002: reference data copied from the prototype (app.js STYLES, PLACEMENTS, PRICING).
-- PLACEHOLDER pricing until the ~50-artist market survey exists (PRD section 6).

INSERT INTO public.style (slug, name_he) VALUES
  ('fineline',  'קווים עדינים'),
  ('minimal',   'מינימליזם'),
  ('blackwork', 'בלאקוורק'),
  ('realism',   'ריאליזם'),
  ('color',     'צבעוני');

INSERT INTO public.placement (slug, name_he, default_cm) VALUES
  ('forearm',  'אמה',          14),
  ('upperarm', 'זרוע / כתף',   22),
  ('calf',     'שוק',          18),
  ('wrist',    'שורש כף היד',  8),
  ('back',     'גב',           40),
  ('chest',    'חזה',          30),
  ('ribs',     'צלעות',        28),
  ('neck',     'צוואר',        12);

INSERT INTO public.pricing_param (kind, key, value, note) VALUES
  ('base',       '',          250,  'ILS, placeholder'),
  ('minimum',    '',          350,  'ILS, placeholder'),
  ('coverage',   '',          0.6,  'share of the bounding box covered by ink'),
  ('spread_low', '',          0.85, 'estimate range lower multiplier'),
  ('spread_high','',          1.25, 'estimate range upper multiplier'),
  ('per_cm2', 'fineline',     7,    'ILS per cm2, placeholder'),
  ('per_cm2', 'minimal',      6,    'ILS per cm2, placeholder'),
  ('per_cm2', 'blackwork',    10,   'ILS per cm2, placeholder'),
  ('per_cm2', 'realism',      20,   'ILS per cm2, placeholder'),
  ('per_cm2', 'color',        14,   'ILS per cm2, placeholder'),
  ('placement', 'forearm',    1,    NULL),
  ('placement', 'upperarm',   1,    NULL),
  ('placement', 'calf',       1,    NULL),
  ('placement', 'wrist',      1.1,  NULL),
  ('placement', 'back',       0.95, NULL),
  ('placement', 'chest',      1.15, NULL),
  ('placement', 'ribs',       1.3,  NULL),
  ('placement', 'neck',       1.35, NULL),
  ('complexity', '1',         0.85, NULL),
  ('complexity', '2',         1,    NULL),
  ('complexity', '3',         1.35, NULL),
  ('color',      '',          1.25, 'multiplier when colour ink is used'),
  ('cover_up',   '',          1.3,  'multiplier for cover-up work'),
  ('deposit',    '',          0.15, 'deposit share = platform commission (PRD section 2)');
