/* Utilidades compartidas por las Netlify Functions del PEC. */
const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');

let _admin = null;
function db() {
  if (!_admin) _admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  return _admin;
}

const json = (statusCode, body) => ({ statusCode, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, body: JSON.stringify(body) });
const fail = (statusCode, error) => json(statusCode, { error });
function parse(event) { try { return JSON.parse(event.body || '{}'); } catch (e) { return null; } }
const uid = (p = '') => p + Date.now().toString(36) + crypto.randomBytes(4).toString('hex');

function header(event, name) { const h = event.headers || {}; return h[name] || h[name.toLowerCase()] || ''; }
function siteUrl(event) {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, '');
  const host = header(event || {}, 'host');
  return host ? `${header(event, 'x-forwarded-proto') || 'https'}://${host}` : '';
}
function rp(event) {
  const origin = siteUrl(event);
  return { origin, rpID: process.env.RP_ID || new URL(origin).hostname };
}

/* Sesión del pedido. Además del token de Supabase, exige que la sesión esté verificada con
   huella / rostro (tabla verified_sessions), igual que la base de datos (pec_session_ok).
   opts.allowUnverified: para los pasos del propio login (estado, registrar la primera huella). */
const SESSION_DAYS = 30;
async function auth(event, opts = {}) {
  const token = header(event, 'authorization').replace(/^Bearer\s+/i, '');
  if (!token) return { error: fail(401, 'Falta iniciar sesión') };
  const { data, error } = await db().auth.getUser(token);
  if (error || !data || !data.user) return { error: fail(401, 'Sesión inválida o vencida') };
  const { data: member } = await db().from('members').select('*').eq('user_id', data.user.id).eq('active', true).maybeSingle();
  if (!member) return { error: fail(403, 'Tu cuenta no está en el padrón del PEC') };
  let sessionId = null;
  try { sessionId = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).session_id || null; } catch (e) { /* token sin sesión */ }
  const [{ count: pks }, { data: vs }, { data: cfg }] = await Promise.all([
    db().from('passkeys').select('id', { count: 'exact', head: true }).eq('member_id', member.id),
    sessionId ? db().from('verified_sessions').select('created_at').eq('session_id', sessionId).eq('member_id', member.id).maybeSingle() : Promise.resolve({ data: null }),
    db().from('pec_settings').select('require_passkey').eq('id', 1).maybeSingle()
  ]);
  const hasPasskeys = (pks || 0) > 0, requirePasskey = !cfg || cfg.require_passkey !== false;
  const verified = !!(vs && Date.now() - new Date(vs.created_at).getTime() < SESSION_DAYS * 864e5) || (!requirePasskey && !hasPasskeys);
  if (!verified && !opts.allowUnverified) return { error: json(403, { error: 'Confirmá tu identidad con la huella o el rostro para continuar', code: 'unverified' }) };
  return { user: data.user, member, coord: member.admin || member.mesa || member.area === 'control', sessionId, verified, hasPasskeys, requirePasskey };
}

/* Registro de accesos (lo ven los administradores en Gestión). Nunca rompe el pedido. */
async function accessLog(memberId, ev, detail) {
  try { await db().from('access_log').insert({ ts: Date.now(), member_id: memberId || null, event: ev, detail: String(detail || '').slice(0, 200) }); } catch (e) { /* noop */ }
}
const clientInfo = event => [header(event, 'x-nf-client-connection-ip') || header(event, 'x-forwarded-for').split(',')[0], (header(event, 'user-agent').match(/\(([^)]+)\)/) || [])[1] || ''].filter(Boolean).join(' · ').slice(0, 160);

function normalizePhone(phone) {
  if (!phone) return null;
  const t = String(phone).trim(), plus = t.startsWith('+') ? '+' : '', d = t.replace(/[^\d]/g, '');
  if (!d) return null;
  if (plus) return '+' + d;
  // Sin código de país: se usa DEFAULT_COUNTRY_CODE (595 = Paraguay, por defecto). 0981 555 120 → +595981555120
  const cc = (process.env.DEFAULT_COUNTRY_CODE || '595').replace(/\D/g, '');
  return cc ? '+' + cc + d.replace(/^0/, '') : d;
}
const phoneTail = p => String(p || '').replace(/\D/g, '').slice(-8);   // para comparar números con o sin prefijos

/* Link firmado para confirmar una alerta sin abrir sesión (SMS, WhatsApp, push). */
function ackToken(alertId, memberId) {
  const b = s => Buffer.from(String(s)).toString('base64url');
  const sig = crypto.createHmac('sha256', process.env.ACK_SECRET || 'falta-ACK_SECRET').update(alertId + '|' + memberId).digest('base64url').slice(0, 24);
  return `${b(alertId)}.${b(memberId)}.${sig}`;
}
function readAckToken(t) {
  const [a, m] = String(t || '').split('.');
  if (!a || !m) return null;
  const alertId = Buffer.from(a, 'base64url').toString(), memberId = Buffer.from(m, 'base64url').toString();
  const good = ackToken(alertId, memberId);
  if (good.length !== String(t).length || !crypto.timingSafeEqual(Buffer.from(good), Buffer.from(String(t)))) return null;
  return { alertId, memberId };
}

const TEAMS = { sala: 1, campo: 1 };
/* Mismo criterio que la app para saber a quién le llega una alerta o un canal. */
function inTarget(m, target) {
  if (!m.active) return false;
  if (target === 'todos' || target === 'general') return true;
  if (TEAMS[target]) return m.team === target;
  if (target === 'mesa') return m.mesa || m.admin;
  return m.area === String(target).replace(/^a-/, '');
}

const ALT = { activacion: 'ACTIVACIÓN', urgente: 'URGENTE', info: 'Aviso' };
const ACK = { recibido: 'Recibido', camino: 'En camino', sitio: 'En posición', nodisp: 'No disponible' };
const ACK_TO_STATUS = { camino: 'camino', sitio: 'sitio', nodisp: 'fuera' };

/* Guarda la confirmación de una alerta (desde link, SMS o push) y actualiza el estado de la persona. */
async function saveAck(alertId, member, st, via) {
  const now = Date.now();
  const { error } = await db().from('alert_acks').upsert({ id: `${alertId}:${member.id}`, alert_id: alertId, member_id: member.id, st, ts: now }, { onConflict: 'id' });
  if (error) throw error;
  const next = ACK_TO_STATUS[st] || (member.st === 'fuera' ? 'disponible' : member.st);
  if (next !== member.st) await db().from('members').update({ st: next, st_at: now }).eq('id', member.id);
  const { data: al } = await db().from('alerts').select('title').eq('id', alertId).maybeSingle();
  await db().from('log').insert({ id: uid('l'), ts: now, who: member.name, text: `Respondió la alerta «${al ? al.title : alertId}»: ${ACK[st]} (${via})` });
}

module.exports = { accessLog, clientInfo,  db, json, fail, parse, uid, header, siteUrl, rp, auth, normalizePhone, phoneTail, ackToken, readAckToken, inTarget, ALT, ACK, saveAck };
