/* Login biométrico con passkeys (WebAuthn): huella, rostro o PIN del teléfono.
   La clave privada nunca sale del teléfono; el servidor guarda solo la clave pública.
   POST { action }:
     reg-options / reg-verify   → registrar este dispositivo (requiere sesión iniciada con el código por email)
     login-options / login-verify → entrar sin email: devuelve un token de un solo uso para abrir la sesión
     list / remove              → mis dispositivos registrados */
const { generateRegistrationOptions, verifyRegistrationResponse, generateAuthenticationOptions, verifyAuthenticationResponse } = require('@simplewebauthn/server');
const { isoUint8Array, isoBase64URL } = require('@simplewebauthn/server/helpers');
const { db, auth, parse, json, fail, rp, uid } = require('../lib/common');

const RP_NAME = 'PEC · Plan de Emergencia Comunitario';
async function saveChallenge(challenge, kind, memberId) {
  await db().from('webauthn_challenges').delete().lt('created_at', new Date(Date.now() - 600e3).toISOString());
  const { data, error } = await db().from('webauthn_challenges').insert({ challenge, kind, member_id: memberId || null }).select('id').single();
  if (error) throw error; return data.id;
}
async function takeChallenge(id, kind) {
  const { data } = await db().from('webauthn_challenges').delete().eq('id', id).eq('kind', kind).select('*').maybeSingle();
  if (!data || Date.now() - new Date(data.created_at).getTime() > 300e3) return null;   // 5 minutos
  return data;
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
      if (!pk) return fail(404, 'Este dispositivo no está registrado. Entrá con el código por email y registralo.');
      const v = await verifyAuthenticationResponse({ response: b.response, expectedChallenge: ch.challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true,
        credential: { id: pk.id, publicKey: isoBase64URL.toBuffer(pk.public_key), counter: Number(pk.counter), transports: pk.transports } });
      if (!v.verified) return fail(401, 'No se pudo verificar la huella.');
      await db().from('passkeys').update({ counter: v.authenticationInfo.newCounter, last_used_at: new Date().toISOString() }).eq('id', pk.id);
      const { data: m } = await db().from('members').select('id, email, name, active').eq('id', pk.member_id).maybeSingle();
      if (!m || !m.active || !m.email) return fail(403, 'Tu cuenta no está activa en el PEC.');
      const { data: link, error } = await db().auth.admin.generateLink({ type: 'magiclink', email: m.email });
      if (error) return fail(500, error.message);
      return json(200, { tokenHash: link.properties.hashed_token, email: m.email, member: m.id, name: m.name });
    }

    const a = await auth(event); if (a.error) return a.error;
    if (b.action === 'list') {
      const { data } = await db().from('passkeys').select('id, device, created_at, last_used_at').eq('member_id', a.member.id).order('created_at');
      return json(200, { devices: data || [] });
    }
    if (b.action === 'remove') { await db().from('passkeys').delete().eq('id', b.id || '').eq('member_id', a.member.id); return json(200, { ok: true }); }
    if (b.action === 'reg-options') {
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
      const c = v.registrationInfo.credential;
      const { error } = await db().from('passkeys').insert({ id: c.id, member_id: a.member.id, public_key: isoBase64URL.fromBuffer(c.publicKey), counter: c.counter,
        transports: c.transports || [], device: String(b.device || '').slice(0, 80) });
      if (error) return fail(500, error.message);
      await db().from('log').insert({ id: uid('l'), ts: Date.now(), who: a.member.name, text: `Registró un dispositivo con huella / rostro${b.device ? ': ' + String(b.device).slice(0, 80) : ''}` });
      return json(200, { ok: true });
    }
    return fail(400, 'Acción desconocida');
  } catch (e) { return fail(400, e.message); }
};
