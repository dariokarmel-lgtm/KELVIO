-- Permisos de la base (RLS) y seguridad del acceso. Cargar antes supabase-stub.sql, schema.sql y seed.sql.
-- Cada línea de resultado tiene que terminar en t. Los ERROR son los rechazos esperados.
\set ON_ERROR_STOP 0
\set VERBOSITY terse
select pec_bootstrap_admin('director@x.org','Director','11 1') as boot \gset
select 'S0 bootstrap devuelve código', :'boot' ~ 'código de activación: [A-Z0-9]{4}-[A-Z0-9]{4}';
select id as admin_id from members where admin \gset
insert into verified_sessions (session_id, member_id, method) values ('00000000-0000-0000-0000-000000000001', :'admin_id', 'passkey');
-- admin crea el padrón (como authenticated)
set role authenticated; set test.uid = '00000000-0000-0000-0000-000000000001';
insert into members (id,user_id,email,name,area,team) values ('c1','00000000-0000-0000-0000-000000000002','control@x.org','Control','control','sala');
insert into members (id,user_id,email,name,area,team) values ('f1','00000000-0000-0000-0000-000000000003','campo@x.org','Campo','seguridad','campo');
insert into members (id,user_id,email,name,area,team,mesa,role) values ('m1','00000000-0000-0000-0000-000000000004','mesa@x.org','Mesa','direccion','sala',true,'Asesora jurídica');
reset role;
insert into verified_sessions (session_id, member_id, method) values ('00000000-0000-0000-0000-000000000002','c1','passkey'),('00000000-0000-0000-0000-000000000003','f1','passkey'),('00000000-0000-0000-0000-000000000004','m1','passkey');
set role authenticated; set test.uid = '00000000-0000-0000-0000-000000000001';
insert into messages (id,ch,ts,from_member,text) values ('msg-mesa','mesa',1,:'admin_id','solo mesa');
insert into alerts (id,ts,from_member,type,target,title) values ('al1',1,:'admin_id','activacion','todos','Activación');
select 'T1 admin ve 4 miembros', count(*) = 4 from members;
-- campo
set test.uid = '00000000-0000-0000-0000-000000000003';
select 'T2 campo lee areas', count(*) > 0 from areas;
insert into items (id,ts,updated_at,title) values ('it1',1,1,'reporte del campo');
select 'T3 campo crea item', count(*) = 1 from items where id='it1';
insert into decisions (id,ts,text) values ('d1',1,'no debería');
select 'T4 campo NO crea decisión', count(*) = 0 from decisions;
select 'T5 campo NO ve canal mesa', count(*) = 0 from messages where ch='mesa';
insert into messages (id,ch,ts,from_member,text) values ('x1','mesa',1,'f1','intruso');
insert into messages (id,ch,ts,from_member,text) values ('x2','campo',1,'c1','suplanta a otro');
insert into messages (id,ch,ts,from_member,text) values ('x3','campo',1,'f1','ok');
select 'T6 campo solo escribe a su nombre y fuera de mesa', array_agg(id order by id) = array['x3'] from messages where id like 'x%';
insert into alerts (id,ts,from_member,type,target,title) values ('al-todos',1,'f1','urgente','todos','no');
insert into alerts (id,ts,from_member,type,target,title) values ('al-sala',1,'f1','urgente','sala','pide apoyo');
select 'T7 campo alerta solo a la sala', array_agg(id) = array['al-sala'] from alerts where id in ('al-todos','al-sala');
update members set st='camino', loc='plaza' where id='f1';
select 'T8 campo actualiza su estado', st = 'camino' from members where id='f1';
update members set admin=true where id='f1';
select 'T9 campo NO se hace admin', admin = false from members where id='f1';
update members set st='fuera' where id='c1';
select 'T10 campo NO edita a otro', st = 'disponible' from members where id='c1';
delete from items where id='it1';
select 'T11 campo NO borra items', count(*) = 1 from items where id='it1';
insert into alert_acks (id,alert_id,member_id,st,ts) values ('al1:f1','al1','f1','camino',2);
insert into alert_acks (id,alert_id,member_id,st,ts) values ('al1:c1','al1','c1','camino',2);
select 'T12 campo confirma solo la suya', array_agg(id) = array['al1:f1'] from alert_acks;
update crisis_state set active=true where id=1;
select 'T13 campo NO cambia la crisis', active = false from crisis_state;
select 'T14 campo NO ve passkeys', count(*) = 0 from passkeys;
-- control
set test.uid = '00000000-0000-0000-0000-000000000002';
update members set st='apoyo' where id='f1';
select 'T15 control corrige estado de otro', st = 'apoyo' from members where id='f1';
insert into alerts (id,ts,from_member,type,target,title) values ('al2',1,'c1','urgente','todos','ok');
select 'T16 control alerta a todos', count(*) = 1 from alerts where id='al2';
update crisis_state set active=true, level=3 where id=1;
select 'T17 control activa crisis', active from crisis_state;
delete from items where id='it1';
select 'T18 control borra items', count(*) = 0 from items where id='it1';
insert into decisions (id,ts,text) values ('d2',1,'no');
select 'T19 control NO decide', count(*) = 0 from decisions;
-- mesa
set test.uid = '00000000-0000-0000-0000-000000000004';
insert into decisions (id,ts,text,by_name) values ('d3',1,'Evacuar','Mesa');
select 'T20 mesa decide', count(*) = 1 from decisions;
select 'T21 mesa ve canal mesa', count(*) = 1 from messages where ch='mesa';
update members set mesa=false where id='m1';
select 'T22 mesa NO se quita roles sola', mesa from members where id='m1';
-- anon
reset test.uid; set role anon;
select 'T23 anon no lee nada' , (select count(*) from areas) = 0;
reset role;
select 'T24 realtime tablas', count(*) = 12 from pg_publication_tables where pubname='supabase_realtime';

-- ===== seguridad del acceso =====
set role authenticated;
-- sesión abierta solo con el código por email (no figura en verified_sessions)
set test.uid = '00000000-0000-0000-0000-000000000003'; set test.sid = '99999999-0000-0000-0000-000000000003';
select 'S1 sesión sin huella NO ve miembros', count(*) = 0 from members;
select 'S2 sesión sin huella NO ve mensajes', count(*) = 0 from messages;
insert into items (id,ts,updated_at,title) values ('s-it','1','1','intruso');
reset test.sid;
select 'S3 sesión sin huella NO crea items', count(*) = 0 from items where id='s-it';
-- la misma persona con su sesión verificada sí
select 'S4 sesión con huella ve miembros', count(*) = 4 from members;
-- funciones de servidor no ejecutables desde la app
select 'S5a', pec_bootstrap_admin('campo@x.org','Yo','1');
select 'S5b', pec_issue_enroll_code('f1');
select 'S6 campo sigue sin ser admin', admin = false from members where id='f1';
select 'S7 NO lee sesiones verificadas', count(*) from verified_sessions;
insert into verified_sessions (session_id, member_id, method) values ('99999999-0000-0000-0000-000000000003','f1','passkey');
select 'S8 NO lee códigos', count(*) from enroll_codes;
insert into access_log (ts, member_id, event) values (1,'f1','login');
select 'S9 campo NO ve accesos', count(*) = 0 from access_log;
reset role;
insert into access_log (ts, member_id, event) values (1,'f1','login');
set role authenticated; set test.uid = '00000000-0000-0000-0000-000000000001';
select 'S10 admin ve accesos', count(*) = 1 from access_log;
-- persona dada de baja: su sesión verificada deja de servir
reset role; update members set active=false where id='f1'; set role authenticated;
set test.uid = '00000000-0000-0000-0000-000000000003';
select 'S11 baja: no ve nada', count(*) = 0 from members;
reset role; update members set active=true where id='f1';
-- modo sin huella obligatoria: quien no tiene passkey entra con el email
update pec_settings set require_passkey=false; set role authenticated;
set test.uid = '00000000-0000-0000-0000-000000000003'; set test.sid = '99999999-0000-0000-0000-000000000003';
select 'S12 sin huella obligatoria y sin passkey: entra', count(*) = 4 from members;
reset role; insert into passkeys (id, member_id, public_key) values ('pk1','f1','x'); set role authenticated;
select 'S13 ...pero si ya tiene passkey, el email solo no alcanza', count(*) = 0 from members;
reset role; update pec_settings set require_passkey=true;
