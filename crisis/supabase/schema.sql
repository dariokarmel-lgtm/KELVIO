-- ============================================================
-- PEC · Plan de Emergencia Comunitario — esquema de Supabase
-- Correr completo en el SQL Editor de un proyecto NUEVO de Supabase,
-- después correr supabase/seed.sql. Ver README para el paso a paso.
--
-- Convenciones: todos los ids son texto (los genera la app) y los
-- tiempos son milisegundos (bigint), igual que en el cliente.
-- ============================================================

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- ---------- tablas de configuración ----------
create table if not exists areas (
  id text primary key,
  sort int not null default 0,
  name text not null,
  full_name text not null,
  lead text not null default '',
  phone text not null default '',
  mission text not null default '',
  resp jsonb not null default '[]'::jsonb
);

create table if not exists checklist_items (
  id text primary key,
  area_id text not null references areas(id) on delete cascade,
  sort int not null default 0,
  phase text not null check (phase in ('act','resp','cierre')),
  text text not null,
  done boolean not null default false,
  done_by text not null default '',
  done_at bigint not null default 0
);

create table if not exists members (
  id text primary key,
  user_id uuid unique references auth.users(id) on delete set null,
  email text,
  name text not null,
  area text not null references areas(id),
  team text not null default 'sala' check (team in ('sala','campo')),
  st text not null default 'disponible' check (st in ('disponible','camino','sitio','ocupado','apoyo','fuera')),
  st_at bigint not null default 0,
  loc text not null default '',
  phone text not null default '',
  role text not null default '',
  mesa boolean not null default false,   -- integra la Mesa Directiva
  admin boolean not null default false,  -- administra el padrón y los roles
  active boolean not null default true
);
create index if not exists members_phone_idx on members (phone);

create table if not exists crisis_state (
  id int primary key default 1 check (id = 1),
  active boolean not null default false,
  title text not null default '',
  level int not null default 0,
  phase text not null default 'act' check (phase in ('act','resp','cierre')),
  start_at bigint not null default 0
);

-- ---------- operación ----------
create table if not exists items (
  id text primary key,
  ts bigint not null,
  updated_at bigint not null,
  source text not null default 'Otro',
  pri int not null default 3 check (pri between 1 and 4),
  status text not null default 'nuevo' check (status in ('nuevo','verificando','asignado','curso','resuelto','descartado')),
  ver text not null default 'sin' check (ver in ('sin','ok','falso')),
  title text not null,
  detail text not null default '',
  reporter text not null default '',
  contact text not null default '',
  location text not null default '',
  areas text[] not null default '{}',
  decide boolean not null default false
);

create table if not exists item_notes (
  id text primary key,
  item_id text not null references items(id) on delete cascade,
  ts bigint not null,
  by_name text not null default '',
  text text not null
);

create table if not exists tasks (
  id text primary key,
  area text not null references areas(id),
  text text not null,
  done boolean not null default false,
  ts bigint not null,
  from_item text not null default ''
);

create table if not exists decisions (
  id text primary key,
  ts bigint not null,
  text text not null,
  why text not null default '',
  by_name text not null default '',
  areas text[] not null default '{}'
);

create table if not exists messages (
  id text primary key,
  ch text not null,
  ts bigint not null,
  from_member text,
  from_name text not null default '',
  text text not null,
  urgent boolean not null default false,
  kind text not null default 'msg' check (kind in ('msg','report','sos','sms')),
  item text not null default '',
  loc text not null default ''
);
create index if not exists messages_ch_ts_idx on messages (ch, ts);

create table if not exists alerts (
  id text primary key,
  ts bigint not null,
  from_member text,
  type text not null check (type in ('activacion','urgente','info')),
  target text not null,
  need_ack boolean not null default true,
  renotify bigint not null default 0,
  title text not null,
  text text not null default ''
);

create table if not exists alert_acks (
  id text primary key,                 -- alert_id || ':' || member_id
  alert_id text not null references alerts(id) on delete cascade,
  member_id text not null references members(id) on delete cascade,
  st text not null check (st in ('recibido','camino','sitio','nodisp')),
  ts bigint not null,
  unique (alert_id, member_id)
);

create table if not exists log (
  id text primary key,
  ts bigint not null,
  who text not null default '',
  text text not null
);
create index if not exists log_ts_idx on log (ts);

-- ---------- solo para el servidor (Netlify Functions, service_role) ----------
create table if not exists passkeys (
  id text primary key,                 -- credential id (base64url)
  member_id text not null references members(id) on delete cascade,
  public_key text not null,            -- base64url
  counter bigint not null default 0,
  transports text[] not null default '{}',
  device text not null default '',
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

create table if not exists webauthn_challenges (
  id uuid primary key default gen_random_uuid(),
  challenge text not null,
  member_id text,
  kind text not null,
  created_at timestamptz not null default now()
);
alter table webauthn_challenges drop constraint if exists webauthn_challenges_kind_check;
alter table webauthn_challenges add constraint webauthn_challenges_kind_check check (kind in ('register','login','bind'));

-- ---------- seguridad del acceso ----------
-- Sesiones abiertas con huella / rostro (passkey). Una sesión abierta solo con el código
-- por email NO ve ningún dato: la base exige que la sesión figure acá.
create table if not exists verified_sessions (
  session_id uuid primary key,          -- claim session_id del JWT de Supabase
  member_id text not null references members(id) on delete cascade,
  method text not null,                 -- passkey | enroll
  device text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists verified_sessions_member_idx on verified_sessions (member_id);

-- Código de activación: el administrador se lo da a la persona en mano o por teléfono.
-- Se pide (además del código por email) para registrar la PRIMERA huella. Así, aunque alguien
-- entre al email de un integrante, no puede registrar su propio teléfono.
create table if not exists enroll_codes (
  member_id text primary key references members(id) on delete cascade,
  code_hash text not null,              -- sha256 hex del código sin guiones, en mayúsculas
  expires_at timestamptz not null,
  attempts int not null default 0
);

-- Registro de accesos (lo ven los administradores).
create table if not exists access_log (
  id bigint generated always as identity primary key,
  ts bigint not null,
  member_id text references members(id) on delete set null,
  event text not null,                  -- login | enroll | device_added | device_removed | reset | denied | logout
  detail text not null default ''
);
create index if not exists access_log_ts_idx on access_log (ts);

create table if not exists pec_settings (
  id int primary key default 1 check (id = 1),
  require_passkey boolean not null default true   -- false: quien todavía no registró huella entra solo con el email
);
insert into pec_settings (id) values (1) on conflict (id) do nothing;

create table if not exists push_subscriptions (
  endpoint text primary key,
  member_id text not null references members(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

create table if not exists alert_dispatch (
  id bigint generated always as identity primary key,
  alert_id text not null references alerts(id) on delete cascade,
  member_id text not null references members(id) on delete cascade,
  channel text not null,               -- push | sms | whatsapp | voice
  round int not null default 1,        -- 1 = envío inicial, 2+ = reenvío / escalamiento
  ok boolean not null,
  error text not null default '',
  ts bigint not null
);
create index if not exists alert_dispatch_alert_idx on alert_dispatch (alert_id, member_id);

create table if not exists public_report_rl (
  ip_hash text not null,
  ts bigint not null
);
create index if not exists public_report_rl_idx on public_report_rl (ip_hash, ts);

-- ============================================================
-- Funciones de rol (security definer para no recursar en RLS)
-- ============================================================
-- La sesión actual está verificada con huella (o la persona todavía no tiene huella y la
-- configuración lo permite). Todas las funciones de rol pasan por acá.
create or replace function pec_session_ok() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
      select 1 from verified_sessions v join members m on m.id = v.member_id
      where v.session_id = nullif(auth.jwt() ->> 'session_id', '')::uuid and m.user_id = auth.uid() and m.active
        and v.created_at > now() - interval '30 days')   -- cada 30 días hay que volver a poner la huella
    or (not coalesce((select require_passkey from pec_settings where id = 1), true)
        and not exists (select 1 from passkeys p join members m on m.id = p.member_id where m.user_id = auth.uid()))
$$;

create or replace function pec_member_id() returns text
language sql stable security definer set search_path = public as $$
  select id from members where user_id = auth.uid() and active and pec_session_ok() limit 1
$$;

create or replace function pec_is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select pec_member_id() is not null
$$;

create or replace function pec_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select admin from members where id = pec_member_id()), false)
$$;

create or replace function pec_is_mesa() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select mesa or admin from members where id = pec_member_id()), false)
$$;

-- Coordinación: Mesa Directiva, administradores y Control Room.
create or replace function pec_is_coord() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select mesa or admin or area = 'control' from members where id = pec_member_id()), false)
$$;

create or replace function pec_my_area() returns text
language sql stable security definer set search_path = public as $$
  select area from members where id = pec_member_id()
$$;

-- Un miembro común puede cambiar su estado, equipo y ubicación, pero no
-- darse roles. Solo un administrador (o el servidor / el SQL Editor) puede.
create or replace function pec_members_guard() returns trigger
language plpgsql as $$
begin
  if current_user <> 'authenticated' or pec_is_admin() then
    return new;
  end if;
  if new.admin is distinct from old.admin or new.mesa is distinct from old.mesa
     or new.user_id is distinct from old.user_id or new.email is distinct from old.email
     or new.active is distinct from old.active or new.role is distinct from old.role then
    raise exception 'Solo un administrador del PEC puede cambiar roles o cuentas';
  end if;
  return new;
end $$;

drop trigger if exists members_guard on members;
create trigger members_guard before update on members
  for each row execute function pec_members_guard();

-- ============================================================
-- Row Level Security
-- ============================================================
alter table areas enable row level security;
alter table checklist_items enable row level security;
alter table members enable row level security;
alter table crisis_state enable row level security;
alter table items enable row level security;
alter table item_notes enable row level security;
alter table tasks enable row level security;
alter table decisions enable row level security;
alter table messages enable row level security;
alter table alerts enable row level security;
alter table alert_acks enable row level security;
alter table log enable row level security;
alter table passkeys enable row level security;
alter table webauthn_challenges enable row level security;
alter table push_subscriptions enable row level security;
alter table alert_dispatch enable row level security;
alter table public_report_rl enable row level security;
alter table verified_sessions enable row level security;
alter table enroll_codes enable row level security;
alter table access_log enable row level security;
alter table pec_settings enable row level security;

do $$
declare t text;
begin
  -- Todo miembro activo puede leer la operación.
  foreach t in array array['areas','checklist_items','members','crisis_state','items','item_notes','tasks','decisions','alerts','alert_acks','log'] loop
    execute format('drop policy if exists %I on %I', t || '_select', t);
    execute format('create policy %I on %I for select to authenticated using (pec_is_member())', t || '_select', t);
  end loop;
  -- Tablas que cualquier miembro puede crear y editar; borrar solo coordinación.
  foreach t in array array['items','item_notes','tasks','log'] loop
    execute format('drop policy if exists %I on %I', t || '_insert', t);
    execute format('create policy %I on %I for insert to authenticated with check (pec_is_member())', t || '_insert', t);
    execute format('drop policy if exists %I on %I', t || '_update', t);
    execute format('create policy %I on %I for update to authenticated using (pec_is_member()) with check (pec_is_member())', t || '_update', t);
    execute format('drop policy if exists %I on %I', t || '_delete', t);
    execute format('create policy %I on %I for delete to authenticated using (pec_is_coord())', t || '_delete', t);
  end loop;
end $$;

-- Áreas y estado de crisis: coordinación edita; administradores crean / borran áreas.
drop policy if exists areas_update on areas;
create policy areas_update on areas for update to authenticated using (pec_is_coord()) with check (pec_is_coord());
drop policy if exists areas_insert on areas;
create policy areas_insert on areas for insert to authenticated with check (pec_is_admin());
drop policy if exists areas_delete on areas;
create policy areas_delete on areas for delete to authenticated using (pec_is_admin());

drop policy if exists crisis_state_write on crisis_state;
create policy crisis_state_write on crisis_state for insert to authenticated with check (pec_is_coord());
drop policy if exists crisis_state_update on crisis_state;
create policy crisis_state_update on crisis_state for update to authenticated using (pec_is_coord()) with check (pec_is_coord());

-- Checklists: cualquier miembro marca; administradores cambian la estructura.
drop policy if exists checklist_items_update on checklist_items;
create policy checklist_items_update on checklist_items for update to authenticated using (pec_is_member()) with check (pec_is_member());
drop policy if exists checklist_items_insert on checklist_items;
create policy checklist_items_insert on checklist_items for insert to authenticated with check (pec_is_admin());
drop policy if exists checklist_items_delete on checklist_items;
create policy checklist_items_delete on checklist_items for delete to authenticated using (pec_is_admin());

-- Padrón: cada uno edita su estado; coordinación corrige el de otros; admin da de alta y baja.
drop policy if exists members_update on members;
create policy members_update on members for update to authenticated
  using (id = pec_member_id() or pec_is_coord()) with check (id = pec_member_id() or pec_is_coord());
drop policy if exists members_insert on members;
create policy members_insert on members for insert to authenticated with check (pec_is_admin());
drop policy if exists members_delete on members;
create policy members_delete on members for delete to authenticated using (pec_is_admin());

-- Decisiones: solo la Mesa Directiva (y administradores) las registra.
drop policy if exists decisions_insert on decisions;
create policy decisions_insert on decisions for insert to authenticated with check (pec_is_mesa());
drop policy if exists decisions_update on decisions;
create policy decisions_update on decisions for update to authenticated using (pec_is_mesa()) with check (pec_is_mesa());
drop policy if exists decisions_delete on decisions;
create policy decisions_delete on decisions for delete to authenticated using (pec_is_coord());

-- Mensajes: el canal "mesa" es privado de la Mesa Directiva. Nadie escribe a nombre de otro.
drop policy if exists messages_select on messages;
create policy messages_select on messages for select to authenticated
  using (pec_is_member() and (ch <> 'mesa' or pec_is_mesa()));
drop policy if exists messages_insert on messages;
create policy messages_insert on messages for insert to authenticated
  with check (pec_is_member() and from_member = pec_member_id() and (ch <> 'mesa' or pec_is_mesa()));
drop policy if exists messages_update on messages;
create policy messages_update on messages for update to authenticated
  using (pec_is_member() and (ch <> 'mesa' or pec_is_mesa())) with check (pec_is_member() and (ch <> 'mesa' or pec_is_mesa()));
drop policy if exists messages_delete on messages;
create policy messages_delete on messages for delete to authenticated using (pec_is_coord());

-- Alertas: coordinación alerta a cualquiera; un miembro solo a la sala o a su propia área
-- (por ejemplo, el pedido de apoyo desde el campo).
drop policy if exists alerts_insert on alerts;
create policy alerts_insert on alerts for insert to authenticated
  with check (pec_is_member() and from_member = pec_member_id() and (pec_is_coord() or target in ('sala', pec_my_area())));
drop policy if exists alerts_update on alerts;
create policy alerts_update on alerts for update to authenticated
  using (pec_is_coord() or from_member = pec_member_id()) with check (pec_is_coord() or from_member = pec_member_id());
drop policy if exists alerts_delete on alerts;
create policy alerts_delete on alerts for delete to authenticated using (pec_is_coord());

-- Confirmaciones: cada uno responde por sí; coordinación puede cargar la de alguien que avisó por teléfono.
drop policy if exists alert_acks_insert on alert_acks;
create policy alert_acks_insert on alert_acks for insert to authenticated
  with check (member_id = pec_member_id() or pec_is_coord());
drop policy if exists alert_acks_update on alert_acks;
create policy alert_acks_update on alert_acks for update to authenticated
  using (member_id = pec_member_id() or pec_is_coord()) with check (member_id = pec_member_id() or pec_is_coord());
drop policy if exists alert_acks_delete on alert_acks;
create policy alert_acks_delete on alert_acks for delete to authenticated using (pec_is_coord());

-- Coordinación puede ver por qué canal salió cada alerta.
drop policy if exists alert_dispatch_select on alert_dispatch;
create policy alert_dispatch_select on alert_dispatch for select to authenticated using (pec_is_coord());

-- Registro de accesos: solo administradores.
drop policy if exists access_log_select on access_log;
create policy access_log_select on access_log for select to authenticated using (pec_is_admin());

-- passkeys, webauthn_challenges, push_subscriptions, verified_sessions, enroll_codes y public_report_rl no tienen
-- políticas: solo las Netlify Functions (service_role) las tocan.

grant usage on schema public to authenticated;
grant select, insert, update, delete on areas, checklist_items, members, crisis_state, items, item_notes,
  tasks, decisions, messages, alerts, alert_acks, log to authenticated;
grant select on alert_dispatch, access_log to authenticated;

-- ============================================================
-- Tiempo real: la app escucha cambios de estas tablas.
-- ============================================================
do $$
declare t text;
begin
  foreach t in array array['areas','checklist_items','members','crisis_state','items','item_notes','tasks','decisions','messages','alerts','alert_acks','log'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = t) then
      execute format('alter publication supabase_realtime add table %I', t);
    end if;
  end loop;
end $$;

-- ============================================================
-- Código de activación para registrar la primera huella (vence en 7 días, 5 intentos).
-- Lo usan pec_bootstrap_admin y la función admin-members. No se puede llamar desde la app.
-- ============================================================
create or replace function pec_issue_enroll_code(p_member text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare abc text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; code text := ''; b bytea := gen_random_bytes(8); i int;
begin
  for i in 0..7 loop code := code || substr(abc, (get_byte(b, i) % 31) + 1, 1); end loop;
  insert into enroll_codes (member_id, code_hash, expires_at, attempts)
  values (p_member, encode(digest(code, 'sha256'), 'hex'), now() + interval '7 days', 0)
  on conflict (member_id) do update set code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0;
  return substr(code, 1, 4) || '-' || substr(code, 5, 4);
end $$;
revoke execute on function pec_issue_enroll_code(text) from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then revoke execute on function pec_issue_enroll_code(text) from anon; end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then revoke execute on function pec_issue_enroll_code(text) from authenticated; end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then grant execute on function pec_issue_enroll_code(text) to service_role; end if;
end $$;

-- ============================================================
-- Primer administrador. Uso (en el SQL Editor, una sola vez):
--   1. Authentication → Users → Add user → con tu email.
--   2. select pec_bootstrap_admin('tu@email.com', 'Tu Nombre', '+595 981 555 000');
--      Devuelve tu código de activación: lo vas a necesitar para registrar tu huella.
-- ============================================================
create or replace function pec_bootstrap_admin(p_email text, p_name text, p_phone text default '')
returns text language plpgsql security definer set search_path = public, auth, extensions as $$
declare uid uuid; mid text;
begin
  select id into uid from auth.users where lower(email) = lower(p_email);
  if uid is null then
    raise exception 'Primero creá el usuario % en Authentication → Users', p_email;
  end if;
  mid := 'm-' || substr(replace(uid::text, '-', ''), 1, 12);
  insert into members (id, user_id, email, name, area, team, phone, role, mesa, admin)
  values (mid, uid, lower(p_email), p_name, 'direccion', 'sala', p_phone, 'Director del PEC', true, true)
  on conflict (user_id) do update set admin = true, mesa = true, active = true
  returning id into mid;
  return 'Administrador ' || mid || ' · código de activación: ' || pec_issue_enroll_code(mid);
end $$;
revoke execute on function pec_bootstrap_admin(text, text, text) from public;
-- En Supabase las funciones nuevas quedan ejecutables por anon y authenticated: hay que quitarlo
-- explícitamente, si no cualquier integrante podría nombrarse administrador.
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then revoke execute on function pec_bootstrap_admin(text, text, text) from anon; end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then revoke execute on function pec_bootstrap_admin(text, text, text) from authenticated; end if;
end $$;
