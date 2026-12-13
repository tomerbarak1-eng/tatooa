-- The 5 demo artists from app.js (ARTISTS). They are made-up DEMO data, not real artists.
-- Running this again updates them instead of adding duplicates.

insert into artists (id, name, studio, city, styles, rating, reviews, factor, min_price, cover_up, portfolio, is_demo) values
  ('a1', 'נועה ל.', 'סטודיו קו דק', 'תל אביב', '{fineline,minimal}', 4.9, 128, 1.10, 400, false, '{flower,moon,script}', true),
  ('a2', 'עידו ב.', 'Black Ink', 'רמת גן', '{blackwork,minimal}', 4.7, 86, 1.00, 500, true, '{wave,swallow,geo}', true),
  ('a3', 'מאיה ש.', 'Realism Lab', 'חיפה', '{realism,blackwork}', 4.8, 64, 1.25, 900, true, '{swallow,mandala,moon}', true),
  ('a4', 'אורי כ.', 'Color Room', 'באר שבע', '{color,fineline}', 4.6, 41, 0.90, 350, false, '{flower,mandala,wave}', true),
  ('a5', 'דנה ר.', 'Geometry Studio', 'ירושלים', '{minimal,fineline,blackwork}', 4.8, 97, 0.95, 400, false, '{geo,mandala,script}', true)
on conflict (id) do update set
  name = excluded.name, studio = excluded.studio, city = excluded.city, styles = excluded.styles,
  rating = excluded.rating, reviews = excluded.reviews, factor = excluded.factor,
  min_price = excluded.min_price, cover_up = excluded.cover_up, portfolio = excluded.portfolio,
  is_demo = excluded.is_demo;
