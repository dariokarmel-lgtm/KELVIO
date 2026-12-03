/* Login biométrico con passkeys (WebAuthn): huella, rostro o PIN del teléfono.
   La clave privada nunca sale del teléfono; el servidor guarda solo la clave pública.

   Reglas de seguridad:
   - Una sesión abierta solo con el código por email NO ve datos: la base de datos exige que la sesión
     esté en verified_sessions, y eso solo pasa al entrar con huella o al registrar la primera huella.
   - Registrar la PRIMERA huella pide además el código de activación que da un administrador
     (en mano o por teléfono). Quien entre al email de un integrante no puede sumar su propio teléfono.
   - Sumar otro dispositivo pide una sesión ya verificada con huella.
   - Cada 30 días se vuelve a pedir la huella. Todo queda en el registro de accesos.

   POST { action }:
     status                      → { member, hasPasskeys, verified, requirePasskey, codeExpired }
     login-options / login-verify→ entrar con huella: devuelve el token de un solo uso + bindId
                                   (o, si ya hay sesión de esa persona, la marca verificada: desbloqueo)
     bind                        → marca la sesión recién abierta como verificada (con el bindId)
     reg-options / reg-verify    → registrar este dispositivo ({ code } si es la primera huella)
     list / remove               → mis dispositivos registrados
     logout                      → cierra esta sesión verificada */
const crypto = require('crypto');
const { generateRegistrationOptions, verifyRegistrationResponse, generateAuthenticationOptions, verifyAuthenticationResponse } = require('@simplewebauthn/server');
const { isoUint8Array, isoBase64URL } = require('@simplewebauthn/server/helpers');
const { db, auth, parse, json, fail, rp, uid, header, accessLog, clientInfo, normalizePhone } = require('../lib/common');

const RP_NAME = 'PEC · Plan de Emergencia Comunitario', MAX_CODE_TRIES = 5;
async function saveChallenge(challenge, kind, memberId) {
  await db().from('webauthn_challenges').delete().lt('created_at', new Date(Date.now() - 600e3).toISOString());
  const { data, error } = await db().from('webauthn_challenges').insert({ challenge, kind, member_id: memberId || null }).select('id').single();
  if (error) throw error; return data.id;
}
async function takeChallenge(id, kind) {
  if (!/^[0-9a-f-]{36}$/i.test(String(id || ''))) return null;
  const { data } = await db().from('webauthn_challenges').delete().eq('id', id).eq('kind', kind).select('*').maybeSingle();
  if (!data || Date.now() - new Date(data.created_at).getTime() > 300e3) return null;   // 5 minutos
  return data;
}
const device = b => String(b.device || '').replace(/[\u0000-\u001f]/g, '').slice(0, 80);
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const normCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

/* Código de activación: compara el hash, cuenta intentos (máx. 5) y controla el vencimiento. */
async function checkCode(member, code, event) {
  const { data: ec } = await db().from('enroll_codes').select('*').eq('member_id', member.id).maybeSingle();
  if (!ec) return 'No tenés un código de activación vigente. Pedíselo a un administrador del PEC.';
  if (new Date(ec.expires_at) < new Date()) return 'Tu código de activación venció. Pedí uno nuevo a un administrador.';
  if (ec.attempts >= MAX_CODE_TRIES) return 'Demasiados intentos con el código. Pedí uno nuevo a un administrador.';
  const given = Buffer.from(sha(normCode(code))), want = Buffer.from(ec.code_hash);
  if (given.length === want.length && crypto.timingSafeEqual(given, want)) return null;
  await db().from('enroll_codes').update({ attempts: ec.attempts + 1 }).eq('member_id', member.id);
  await accessLog(member.id, 'denied', 'Código de activación incorrecto · ' + clientInfo(event));
  const left = MAX_CODE_TRIES - ec.attempts - 1;
  return left > 0 ? `Código de activación incorrecto. Te quedan ${left} intento${left === 1 ? '' : 's'}.` : 'Código incorrecto. Se bloqueó: pedí uno nuevo a un administrador.';
}

/* Aviso a la persona cuando se suma un dispositivo a su cuenta (push a sus otros teléfonos y SMS si hay Twilio). */
async function warnNewDevice(member, dev) {
  const text = `PEC: se registró un dispositivo nuevo en tu cuenta${dev ? ' (' + dev + ')' : ''}. Si no fuiste vos, avisá ya a un administrador del PEC.`;
  try { const { push } = require('../lib/notify'); await push(member, { title: 'Nuevo dispositivo en tu cuenta', body: text, tag: 'pec-device', url: './#gestion' }); } catch (e) { /* sin push */ }
  if (process.env.TWILIO_ACCOUNT_SID && member.phone) { try { const { sms } = require('../lib/notify'); await sms(normalizePhone(member.phone), text); } catch (e) { /* sin SMS */ } }
}

async function bindSession(a, method, dev) {
  if (!a.sessionId) throw new Error('La sesión no tiene identificador. Volvé a entrar.');
  const { error } = await db().from('verified_sessions').upsert({ session_id: a.sessionId, member_id: a.member.id, method, device: dev || '', created_at: new Date().toISOString() });
  if (error) throw error;
}

exports.handler = async event => {
  if (event.httpMethod !== 'POST') return fail(405, 'Usá POST');
  const b = parse(event) || {}, { origin, rpID } = rp(event);
  try {
    if (b.action === 'login-options') {
      const options = await generateAuthenticationOptions({ rpID, userVerification: 'required', allowCredentials: [] });
      return json(200, { options, challengeId: await saveChallenge(options.challenge, 'login') });
    }
    if (b.action === 'login-verify') {
      const ch = await takeChallenge(b.challengeId, 'login'); if (!ch) return fail(400, 'La solicitud venció. Probá de nuevo.');
      const { data: pk } = await db().from('passkeys').select('*').eq('id', b.response && b.response.id).maybeSingle();
      if (!pk) { await accessLog(null, 'denied', 'Huella no registrada · ' + clientInfo(event)); return fail(404, 'Este dispositivo no está registrado en el PEC (o un administrador restableció tu acceso).'); }
      const v = await verifyAuthenticationResponse({ response: b.response, expectedChallenge: ch.challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true,
        credential: { id: pk.id, publicKey: isoBase64URL.toBuffer(pk.public_key), counter: Number(pk.counter), transports: pk.transports } });
      if (!v.verified) { await accessLog(pk.member_id, 'denied', 'Huella no verificada · ' + clientInfo(event)); return fail(401, 'No se pudo verificar la huella.'); }
      await db().from('passkeys').update({ counter: v.authenticationInfo.newCounter, last_used_at: new Date().toISOString() }).eq('id', pk.id);
      const { data: m } = await db().from('members').select('id, email, name, active').eq('id', pk.member_id).maybeSingle();
      if (!m || !m.active || !m.email) { await accessLog(pk.member_id, 'denied', 'Cuenta inactiva · ' + clientInfo(event)); return fail(403, 'Tu cuenta no está activa en el PEC.'); }
      // Desbloqueo / re-verificación: si ya hay una sesión de esta misma persona, se marca esa sesión.
      if (header(event, 'authorization')) {
        const cur = await auth(event, { allowUnverified: true });
        if (!cur.error && cur.member.id === m.id) {
          await bindSession(cur, 'passkey', pk.device || '');
          await accessLog(m.id, 'login', 'Huella / rostro (desbloqueo) · ' + clientInfo(event));
          return json(200, { bound: true, member: m.id, name: m.name });
        }
      }
      const { data: link, error } = await db().auth.admin.generateLink({ type: 'magiclink', email: m.email });
      if (error) return fail(500, error.message);
      // bindId: prueba de un solo uso de que esta huella se verificó; con él se marca la sesión nueva.
      const bindId = await saveChallenge(crypto.randomBytes(24).toString('base64url') + '|' + (pk.device || ''), 'bind', m.id);
      return json(200, { tokenHash: link.properties.hashed_token, email: m.email, member: m.id, name: m.name, bindId });
    }

    // Desde acá hace falta una sesión de Supabase (puede no estar verificada todavía).
    const a = await auth(event, { allowUnverified: true }); if (a.error) return a.error;

    if (b.action === 'status') {
      let codeState = null;
      if (!a.hasPasskeys) {
        const { data: ec } = await db().from('enroll_codes').select('expires_at, attempts').eq('member_id', a.member.id).maybeSingle();
        codeState = !ec ? 'none' : new Date(ec.expires_at) < new Date() ? 'expired' : ec.attempts >= MAX_CODE_TRIES ? 'locked' : 'ok';
      }
      return json(200, { member: { id: a.member.id, name: a.member.name }, hasPasskeys: a.hasPasskeys, verified: a.verified, requirePasskey: a.requirePasskey, codeState });
    }
    if (b.action === 'bind') {
      const ch = await takeChallenge(b.bindId, 'bind');
      if (!ch || ch.member_id !== a.member.id) return fail(400, 'La verificación venció. Volvé a poner la huella.');
      await bindSession(a, 'passkey', ch.challenge.split('|')[1] || '');
      await accessLog(a.member.id, 'login', 'Huella / rostro · ' + clientInfo(event));
      return json(200, { ok: true });
    }
    if (b.action === 'logout') {
      if (a.sessionId) await db().from('verified_sessions').delete().eq('session_id', a.sessionId);
      await accessLog(a.member.id, 'logout', clientInfo(event));
      return json(200, { ok: true });
    }
    if (b.action === 'reg-options') {
      // Primera huella: código de activación. Otro dispositivo más: sesión ya verificada con huella.
      if (a.hasPasskeys && !a.verified) return json(403, { error: 'Para sumar otro dispositivo primero entrá con la huella de uno ya registrado.', code: 'unverified' });
      if (!a.hasPasskeys && a.requirePasskey) { const bad = await checkCode(a.member, b.code, event); if (bad) return json(403, { error: bad, code: 'enroll_code' }); }
      const { data: mine } = await db().from('passkeys').select('id, transports').eq('member_id', a.member.id);
      const options = await generateRegistrationOptions({ rpName: RP_NAME, rpID, userID: isoUint8Array.fromUTF8String(a.member.id), userName: a.member.email || a.member.name,
        userDisplayName: a.member.name, attestationType: 'none', excludeCredentials: (mine || []).map(c => ({ id: c.id, transports: c.transports })),
        authenticatorSelection: { residentKey: 'required', userVerification: 'required' } });
      return json(200, { options, challengeId: await saveChallenge(options.challenge, 'register', a.member.id) });
    }
    if (b.action === 'reg-verify') {
      const ch = await takeChallenge(b.challengeId, 'register'); if (!ch || ch.member_id !== a.member.id) return fail(400, 'La solicitud venció. Probá de nuevo.');
      const v = await verifyRegistrationResponse({ response: b.response, expectedChallenge: ch.challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true });
      if (!v.verified || !v.registrationInfo) return fail(400, 'No se pudo registrar el dispositivo.');
      const c = v.registrationInfo.credential, dev = device(b), first = !a.hasPasskeys;
      const { error } = await db().from('passkeys').insert({ id: c.id, member_id: a.member.id, public_key: isoBase64URL.fromBuffer(c.publicKey), counter: c.counter, transports: c.transports || [], device: dev });
      if (error) return fail(500, error.message);
      if (first) await db().from('enroll_codes').delete().eq('member_id', a.member.id);   // el código sirve una sola vez
      await bindSession(a, first ? 'enroll' : 'passkey', dev);
      await accessLog(a.member.id, first ? 'enroll' : 'device_added', (dev || 'Dispositivo') + ' · ' + clientInfo(event));
      await db().from('log').insert({ id: uid('l'), ts: Date.now(), who: a.member.name, text: `Registró un dispositivo con huella / rostro${dev ? ': ' + dev : ''}` });
      if (!first) await warnNewDevice(a.member, dev);
      return json(200, { ok: true });
    }

    if (!a.verified) return json(403, { error: 'Confirmá tu identidad con la huella o el rostro para continuar', code: 'unverified' });
    if (b.action === 'list') {
      const { data } = await db().from('passkeys').select('id, device, created_at, last_used_at').eq('member_id', a.member.id).order('created_at');
      return json(200, { devices: data || [] });
    }
    if (b.action === 'remove') {
      const { data: gone } = await db().from('passkeys').delete().eq('id', b.id || '').eq('member_id', a.member.id).select('device');
      if (gone && gone.length) await accessLog(a.member.id, 'device_removed', (gone[0].device || 'Dispositivo') + ' · ' + clientInfo(event));
      return json(200, { ok: true });
    }
    return fail(400, 'Acción desconocida');
  } catch (e) { return fail(400, e.message); }
};
