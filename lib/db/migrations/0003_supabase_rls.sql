-- Zaštita tabela kad je baza na Supabase-u.
--
-- Supabase kroz svoj javni REST API izlaže sve tabele iz šeme `public`. Ključ
-- `anon` je javan (stoji u frontendu svake Supabase aplikacije), pa bi bez ovoga
-- svako mogao da pročita `quiz_users` sa heševima lozinki i sve odgovore
-- učenika — a učenici su maloletni.
--
-- Aplikacija se povezuje direktno kao vlasnik baze, pa na nju RLS ne utiče.
-- Uloge `anon` i `authenticated` postoje samo na Supabase-u; na običnom
-- Postgresu (lokalno, Render) blok ih preskače, pa je migracija bezbedna svuda
-- i može se puštati koliko god puta.
--
-- Šema je `current_schema()`, a ne `public`: kad aplikacija deli Supabase
-- projekat sa drugom (`DATABASE_SCHEMA`), `migrate` postavlja `search_path` na
-- njenu šemu. Inače je to `public`, kao i ranije.

ALTER TABLE quiz_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE attempt_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE study_settings ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA %I FROM %I', current_schema(), r);
      EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA %I FROM %I', current_schema(), r);
    END IF;
  END LOOP;
END
$$;
