-- Mínimo de Supabase para probar schema.sql en un Postgres local vacío (auth.uid, auth.jwt, roles).
create schema auth;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
create function auth.role() returns text language sql stable as $$ select current_setting('test.role', true) $$;
create function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('session_id', coalesce(nullif(current_setting('test.sid', true), ''), current_setting('test.uid', true))) $$;
do $$ begin if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if; if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if; if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if; end $$;
-- como en Supabase: lo nuevo en public queda ejecutable por anon y authenticated
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
grant usage on schema auth to authenticated, anon;
grant execute on all functions in schema auth to authenticated, anon;
create publication supabase_realtime;
insert into auth.users values ('00000000-0000-0000-0000-000000000001','director@x.org'),('00000000-0000-0000-0000-000000000002','control@x.org'),('00000000-0000-0000-0000-000000000003','campo@x.org'),('00000000-0000-0000-0000-000000000004','mesa@x.org');
