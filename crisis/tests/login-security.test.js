/* Prueba de punta a punta del acceso seguro (node tests/login-security.test.js, sin red ni base real): passkey.js + admin-members.js + common.auth,
   con un autenticador WebAuthn por software (criptografía real) y una base en memoria. */
process.env.SITE_URL = 'https://pec.example.org'; process.env.ACK_SECRET = 's';
const crypto = require('crypto');
const ROOT = require('path').join(__dirname, '..') + '/';
let MOCK = null;
require(ROOT + 'node_modules/@supabase/supabase-js').createClient = () => MOCK;
const C = require(ROOT + 'netlify/lib/common');

// ---------- base en memoria con la API encadenable de supabase-js ----------
const T = { members: [], passkeys: [], verified_sessions: [], enroll_codes: [], access_log: [], webauthn_challenges: [], pec_settings: [{ id: 1, require_passkey: true }], log: [], push_subscriptions: [] };
const PK = { members: 'id', passkeys: 'id', verified_sessions: 'session_id', enroll_codes: 'member_id', webauthn_challenges: 'id', push_subscriptions: 'endpoint' };
function from(t) {
  const f = []; let op = 'select', payload = null, wantRows = false, opts = {}, lim = null, ord = null;
  const rows = () => T[t].filter(r => f.every(x => x(r)));
  const run = () => {
    if (op === 'insert') { const ins = [].concat(payload).map(r => Object.assign({}, t === 'webauthn_challenges' ? { id: crypto.randomUUID(), created_at: new Date().toISOString() } : {}, t === 'verified_sessions' ? { created_at: new Date().toISOString() } : {}, r));
      for (const r of ins) if (PK[t] && T[t].some(x => x[PK[t]] === r[PK[t]])) return { error: { message: 'duplicate key' } };
      T[t].push(...ins); return { data: ins, error: null }; }
    if (op === 'upsert') { for (const r of [].concat(payload)) { const i = T[t].findIndex(x => x[PK[t]] === r[PK[t]]); if (i >= 0) T[t][i] = Object.assign(T[t][i], r); else T[t].push(Object.assign({ created_at: new Date().toISOString() }, r)); } return { data: payload, error: null }; }
    if (op === 'update') { const rs = rows(); rs.forEach(r => Object.assign(r, payload)); return { data: rs, error: null }; }
    if (op === 'delete') { const rs = rows(); T[t] = T[t].filter(r => !rs.includes(r)); return { data: rs, error: null }; }
    let rs = rows(); if (ord) rs = rs.slice().sort((a, b) => (a[ord.k] > b[ord.k] ? 1 : -1) * (ord.asc ? 1 : -1)); if (lim) rs = rs.slice(0, lim);
    return opts.head ? { count: rs.length, data: null, error: null } : { data: rs.map(r => Object.assign({}, r)), count: rs.length, error: null };
  };
  const b = {
    select(c, o) { if (op === 'select') opts = o || {}; else wantRows = true; return b; },
    insert(p) { op = 'insert'; payload = p; return b; }, upsert(p) { op = 'upsert'; payload = p; return b; },
    update(p) { op = 'update'; payload = p; return b; }, delete() { op = 'delete'; return b; },
    eq(k, v) { f.push(r => r[k] === v); return b; }, lt(k, v) { f.push(r => r[k] < v); return b; },
    order(k, o) { ord = { k, asc: !o || o.ascending !== false }; return b; }, limit(n) { lim = n; return b; },
    async maybeSingle() { const r = run(); return { data: (r.data || [])[0] || null, error: r.error }; },
    async single() { const r = run(); return { data: (r.data || [])[0] || null, error: r.error }; },
    then(res, rej) { try { res(run()); } catch (e) { rej(e); } }
  };
  return b;
}
const users = { 'u-ana': 'ana@x.org', 'u-dir': 'dir@x.org', 'u-eve': 'eve@x.org' };
const jwt = (sub, sid) => 'h.' + Buffer.from(JSON.stringify({ sub, session_id: sid })).toString('base64url') + '.s';
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
let lastCode = null;
MOCK = ({ from,
  rpc: async (fn, a) => { const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let c = ''; for (const x of crypto.randomBytes(8)) c += abc[x % 31];
    T.enroll_codes = T.enroll_codes.filter(r => r.member_id !== a.p_member); T.enroll_codes.push({ member_id: a.p_member, code_hash: sha(c), expires_at: new Date(Date.now() + 7 * 864e5).toISOString(), attempts: 0 });
    lastCode = c.slice(0, 4) + '-' + c.slice(4); return { data: lastCode, error: null }; },
  auth: { getUser: async tok => { try { const p = JSON.parse(Buffer.from(tok.split('.')[1], 'base64url')); return users[p.sub] ? { data: { user: { id: p.sub, email: users[p.sub] } } } : { data: null, error: { message: 'bad' } }; } catch (e) { return { data: null, error: { message: 'bad' } }; } },
    admin: { generateLink: async ({ email }) => ({ data: { properties: { hashed_token: 'th-' + email } } }), createUser: async ({ email }) => { const id = 'u-' + email.split('@')[0]; users[id] = email; return { data: { user: { id } } }; } } } });
C.db = () => MOCK;
// notify sin push/SMS configurados
const PKF = require(ROOT + 'netlify/functions/passkey.js').handler, ADM = require(ROOT + 'netlify/functions/admin-members.js').handler;
const call = async (h, body, tok) => { const r = await h({ httpMethod: 'POST', headers: Object.assign({ host: 'pec.example.org', 'user-agent': 'Mozilla/5.0 (Linux; Android 14)' }, tok ? { authorization: 'Bearer ' + tok } : {}), body: JSON.stringify(body) }); return { s: r.statusCode, d: JSON.parse(r.body) }; };

// ---------- autenticador WebAuthn por software ----------
function cbor(v) {
  const head = (mt, n) => n < 24 ? Buffer.from([mt << 5 | n]) : n < 256 ? Buffer.from([mt << 5 | 24, n]) : Buffer.from([mt << 5 | 25, n >> 8, n & 255]);
  if (Buffer.isBuffer(v)) return Buffer.concat([head(2, v.length), v]);
  if (typeof v === 'string') { const b = Buffer.from(v); return Buffer.concat([head(3, b.length), b]); }
  if (typeof v === 'number') return v >= 0 ? head(0, v) : head(1, -1 - v);
  if (v instanceof Map) return Buffer.concat([head(5, v.size), ...[...v].flatMap(([k, x]) => [cbor(k), cbor(x)])]);
  return cbor(new Map(Object.entries(v)));
}
class Authenticator {
  constructor(userId) { this.k = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }); this.id = crypto.randomBytes(16); this.count = 0; this.user = userId; }
  ad(rpId, flags, extra) { const c = Buffer.alloc(4); c.writeUInt32BE(this.count); return Buffer.concat([crypto.createHash('sha256').update(rpId).digest(), Buffer.from([flags]), c, extra || Buffer.alloc(0)]); }
  create(o) {
    const jwk = this.k.publicKey.export({ format: 'jwk' });
    const cose = cbor(new Map([[1, 2], [3, -7], [-1, 1], [-2, Buffer.from(jwk.x, 'base64url')], [-3, Buffer.from(jwk.y, 'base64url')]]));
    const len = Buffer.alloc(2); len.writeUInt16BE(this.id.length);
    const authData = this.ad(o.rp.id, 0x45, Buffer.concat([Buffer.alloc(16), len, this.id, cose]));
    const cd = Buffer.from(JSON.stringify({ type: 'webauthn.create', challenge: o.challenge, origin: 'https://pec.example.org', crossOrigin: false }));
    const id = this.id.toString('base64url');
    return { id, rawId: id, type: 'public-key', clientExtensionResults: {}, response: { clientDataJSON: cd.toString('base64url'), attestationObject: cbor(new Map([['fmt', 'none'], ['attStmt', new Map()], ['authData', authData]])).toString('base64url'), transports: ['internal'] } };
  }
  get(o) {
    this.count++; const authData = this.ad(o.rpId, 0x05);
    const cd = Buffer.from(JSON.stringify({ type: 'webauthn.get', challenge: o.challenge, origin: 'https://pec.example.org', crossOrigin: false }));
    const sig = crypto.sign('sha256', Buffer.concat([authData, crypto.createHash('sha256').update(cd).digest()]), this.k.privateKey);
    const id = this.id.toString('base64url');
    return { id, rawId: id, type: 'public-key', clientExtensionResults: {}, response: { clientDataJSON: cd.toString('base64url'), authenticatorData: authData.toString('base64url'), signature: sig.toString('base64url'), userHandle: Buffer.from(this.user).toString('base64url') } };
  }
}

let n = 0, bad = 0;
const ok = (name, cond, extra) => { n++; if (!cond) bad++; console.log((cond ? 'OK   ' : 'FAIL ') + name + (cond ? '' : '  ' + JSON.stringify(extra || ''))); };
async function enroll(tok, a, code) { const o = await call(PKF, { action: 'reg-options', code }, tok); if (o.s !== 200) return o; return call(PKF, { action: 'reg-verify', challengeId: o.d.challengeId, response: a.create(o.d.options), device: 'Android' }, tok); }
async function login(a, tok) { const o = await call(PKF, { action: 'login-options' }); return call(PKF, { action: 'login-verify', challengeId: o.d.challengeId, response: a.get(o.d.options) }, tok); }

(async () => {
  // Administrador inicial (como pec_bootstrap_admin) con sesión verificada
  T.members.push({ id: 'm-dir', user_id: 'u-dir', email: 'dir@x.org', name: 'Director PEC', area: 'direccion', team: 'sala', admin: true, mesa: true, active: true, phone: '' });
  T.verified_sessions.push({ session_id: 'sd1', member_id: 'm-dir', method: 'passkey', created_at: new Date().toISOString() });
  T.passkeys.push({ id: 'dir-pk', member_id: 'm-dir', public_key: 'x', counter: 0 });
  const DIR = jwt('u-dir', 'sd1');

  // Alta: devuelve código de activación
  let r = await call(ADM, { action: 'create', member: { name: 'Ana Campo', area: 'seguridad', team: 'campo', email: 'ana@x.org', phone: '0981 555 120' } }, DIR);
  ok('A1 alta devuelve código XXXX-XXXX', r.s === 200 && /^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(r.d.code), r);
  const anaId = r.d.id, code1 = r.d.code;
  ok('A2 el código se guarda solo como hash', T.enroll_codes.length === 1 && T.enroll_codes[0].code_hash === sha(code1.replace('-', '')) && !JSON.stringify(T).includes(code1));

  // Ana entra con el email: sesión NO verificada
  const ANA = jwt('u-ana', 'sa1');
  r = await call(PKF, { action: 'status' }, ANA);
  ok('B1 status: sin huella, no verificada, código ok', r.s === 200 && !r.d.verified && !r.d.hasPasskeys && r.d.codeState === 'ok', r);
  r = await call(PKF, { action: 'list' }, ANA);
  ok('B2 sin verificar no lista dispositivos', r.s === 403 && r.d.code === 'unverified', r);
  r = await call(require(ROOT + 'netlify/functions/send-sms.js').handler, { ch: 'campo', text: 'x' }, ANA);
  ok('B3 sin verificar no usa otras funciones', r.s === 403 && r.d.code === 'unverified', r);
  const eve = jwt('u-eve', 'se1');
  r = await call(PKF, { action: 'status' }, eve);
  ok('B4 email fuera del padrón: 403', r.s === 403 && r.d.code !== 'unverified', r);
  r = await call(PKF, { action: 'status' }, 'h.' + Buffer.from('{"sub":"u-ana"}').toString('base64url'));
  ok('B5 token sin session_id: no verificada', r.s === 200 && !r.d.verified, r);

  // Registrar huella: sin código / código errado / código correcto
  const anaPhone = new Authenticator(anaId);
  r = await enroll(ANA, anaPhone, '');
  ok('C1 sin código de activación: rechazado', r.s === 403 && r.d.code === 'enroll_code', r);
  r = await enroll(ANA, anaPhone, 'AAAA-BBBB');
  ok('C2 código errado: rechazado y cuenta intento', r.s === 403 && T.enroll_codes[0].attempts === 2 && /quedan 3/.test(r.d.error), r);
  ok('C3 intento rechazado queda en el registro', T.access_log.filter(x => x.event === 'denied').length === 2);
  r = await enroll(ANA, anaPhone, code1.toLowerCase().replace('-', ' '));
  ok('C4 código correcto (minúsculas, con espacio): huella registrada', r.s === 200 && T.passkeys.some(p => p.member_id === anaId), r);
  ok('C5 el código se borra: sirve una sola vez', !T.enroll_codes.some(c => c.member_id === anaId));
  ok('C6 la sesión queda verificada (enroll)', T.verified_sessions.some(v => v.session_id === 'sa1' && v.member_id === anaId && v.method === 'enroll'));
  r = await call(PKF, { action: 'status' }, ANA);
  ok('C7 status ahora verificada', r.d.verified && r.d.hasPasskeys, r);

  // Otra persona con el email de Ana (sesión nueva por código de email): no ve nada y no puede sumar su teléfono
  const THIEF = jwt('u-ana', 'sa-thief'), thiefPhone = new Authenticator(anaId);
  r = await call(PKF, { action: 'status' }, THIEF);
  ok('D1 email robado: sesión no verificada y ya tiene huella', r.s === 200 && !r.d.verified && r.d.hasPasskeys, r);
  r = await enroll(THIEF, thiefPhone, code1);
  ok('D2 email robado: no puede registrar otro teléfono', r.s === 403 && r.d.code === 'unverified', r);
  r = await call(PKF, { action: 'logout' }, THIEF);
  r = await call(PKF, { action: 'list' }, THIEF);
  ok('D3 email robado: no lista dispositivos', r.s === 403, r);

  // Login con huella desde cero (sin sesión): token + bindId → bind
  r = await login(anaPhone);
  ok('E1 login con huella devuelve token y bindId', r.s === 200 && r.d.tokenHash && r.d.bindId && !r.d.bound, r);
  const ANA2 = jwt('u-ana', 'sa2');
  let b = await call(PKF, { action: 'bind', bindId: r.d.bindId }, ANA2);
  ok('E2 bind marca la sesión nueva', b.s === 200 && T.verified_sessions.some(v => v.session_id === 'sa2'), b);
  b = await call(PKF, { action: 'bind', bindId: r.d.bindId }, jwt('u-ana', 'sa3'));
  ok('E3 el bindId sirve una sola vez', b.s === 400, b);
  r = await login(anaPhone);
  b = await call(PKF, { action: 'bind', bindId: r.d.bindId }, DIR);
  ok('E4 bindId de Ana no sirve para otra persona', b.s === 400 && !T.verified_sessions.some(v => v.session_id === 'sd1' && v.member_id === anaId), b);
  // Desbloqueo con sesión existente: marca esa sesión, sin abrir otra
  const ANA4 = jwt('u-ana', 'sa4');
  r = await login(anaPhone, ANA4);
  ok('E5 desbloqueo con sesión: bound, sin token nuevo', r.s === 200 && r.d.bound && !r.d.tokenHash && T.verified_sessions.some(v => v.session_id === 'sa4'), r);
  r = await login(anaPhone, DIR);
  ok('E6 huella de Ana con sesión del Director: no marca la del Director, abre sesión de Ana', r.s === 200 && !r.d.bound && r.d.member === anaId, r);
  ok('E7 contador de la huella avanza', T.passkeys.find(p => p.member_id === anaId).counter === 4);
  // Respuesta repetida (replay)
  const o = await call(PKF, { action: 'login-options' }), resp = anaPhone.get(o.d.options);
  await call(PKF, { action: 'login-verify', challengeId: o.d.challengeId, response: resp });
  r = await call(PKF, { action: 'login-verify', challengeId: o.d.challengeId, response: resp });
  ok('E8 replay de una respuesta: rechazado', r.s === 400, r);
  // Huella de un dispositivo desconocido
  r = await login(new Authenticator('x'));
  ok('E9 dispositivo no registrado: 404 y queda en el registro', r.s === 404 && T.access_log.some(x => x.event === 'denied' && /no registrada/.test(x.detail)), r);

  // Segundo dispositivo: solo con sesión verificada; aviso al dueño
  const tablet = new Authenticator(anaId);
  r = await enroll(ANA2, tablet);
  ok('F1 segundo dispositivo con sesión verificada: ok sin código', r.s === 200 && T.passkeys.filter(p => p.member_id === anaId).length === 2, r);
  ok('F2 queda como device_added', T.access_log.some(x => x.event === 'device_added' && x.member_id === anaId));
  r = await call(PKF, { action: 'list' }, ANA2);
  ok('F3 lista 2 dispositivos', r.s === 200 && r.d.devices.length === 2, r);

  // Vencimiento a los 30 días
  T.verified_sessions.find(v => v.session_id === 'sa2').created_at = new Date(Date.now() - 31 * 864e5).toISOString();
  r = await call(PKF, { action: 'status' }, ANA2);
  ok('G1 sesión verificada hace 31 días: pide huella de nuevo', r.s === 200 && !r.d.verified, r);

  // Restablecer (teléfono perdido): corta todo y emite código nuevo
  r = await call(ADM, { action: 'reset', member: { id: anaId } }, ANA4);
  ok('H1 no-admin no puede restablecer', r.s === 403, r);
  r = await call(ADM, { action: 'reset', member: { id: anaId } }, DIR);
  ok('H2 reset: código nuevo', r.s === 200 && /^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(r.d.code), r);
  ok('H3 reset: sin huellas ni sesiones de Ana', !T.passkeys.some(p => p.member_id === anaId) && !T.verified_sessions.some(v => v.member_id === anaId));
  r = await call(PKF, { action: 'list' }, ANA4);
  ok('H4 la sesión abierta de Ana deja de servir', r.s === 403, r);
  r = await login(anaPhone);
  ok('H5 el teléfono perdido ya no entra', r.s === 404, r);
  const code2 = lastCode;
  r = await enroll(ANA4, new Authenticator(anaId), code1);
  ok('H6 el código viejo no sirve', r.s === 403, r);
  r = await enroll(ANA4, new Authenticator(anaId), code2);
  ok('H7 con el código nuevo registra el teléfono nuevo', r.s === 200, r);

  // Bloqueo por intentos
  r = await call(ADM, { action: 'create', member: { name: 'Beto', area: 'salud', team: 'campo', email: 'beto@x.org' } }, DIR);
  const BETO = jwt('u-beto', 'sb1');
  for (let i = 0; i < 5; i++) await enroll(BETO, new Authenticator(r.d.id), 'ZZZZ-ZZZZ');
  const last = await enroll(BETO, new Authenticator(r.d.id), r.d.code);
  ok('I1 tras 5 intentos el código correcto tampoco sirve', last.s === 403 && /Demasiados/.test(last.d.error), last);
  const sb = await call(PKF, { action: 'status' }, BETO);
  ok('I2 status informa código bloqueado', sb.d.codeState === 'locked', sb);
  T.enroll_codes.find(c => c.member_id === r.d.id).expires_at = new Date(Date.now() - 1000).toISOString();
  ok('I3 status informa código vencido', (await call(PKF, { action: 'status' }, BETO)).d.codeState === 'expired');

  // Baja: corta acceso al instante
  r = await call(ADM, { action: 'deactivate', member: { id: anaId } }, DIR);
  ok('J1 baja ok', r.s === 200, r);
  r = await call(PKF, { action: 'status' }, ANA4);
  ok('J2 tras la baja: sin acceso', r.s === 403, r);
  r = await call(ADM, { action: 'reactivate', member: { id: anaId } }, DIR);
  ok('J3 reactivar emite código nuevo (huellas viejas no vuelven)', r.s === 200 && /-/.test(r.d.code) && !T.passkeys.some(p => p.member_id === anaId), r);

  // Registro de accesos (admin)
  r = await call(ADM, { action: 'access-log' }, DIR);
  ok('K1 admin ve el registro de accesos', r.s === 200 && r.d.entries.length > 10 && r.d.entries[0].ts >= r.d.entries[r.d.entries.length - 1].ts, r.d.entries && r.d.entries.length);
  ok('K2 el registro no guarda códigos', !JSON.stringify(T.access_log).match(/[A-Z0-9]{4}-[A-Z0-9]{4}/));

  // Modo sin huella obligatoria
  T.pec_settings[0].require_passkey = false;
  r = await call(ADM, { action: 'create', member: { name: 'Caro', area: 'salud', team: 'sala', email: 'caro@x.org' } }, DIR);
  r = await call(PKF, { action: 'status' }, jwt('u-caro', 'sc1'));
  ok('L1 sin huella obligatoria: entra con email si no tiene huella', r.d.verified === true, r);

  console.log(`\n${n - bad}/${n} OK`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
