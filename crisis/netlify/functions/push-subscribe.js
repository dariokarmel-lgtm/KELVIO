/* Registra el teléfono para recibir alertas push con la app cerrada.
   GET → clave pública VAPID · POST { subscription } · DELETE { endpoint } */
const { auth, parse, json, fail, db } = require('../lib/common');

exports.handler = async event => {
  if (event.httpMethod === 'GET') return process.env.VAPID_PUBLIC_KEY ? json(200, { publicKey: process.env.VAPID_PUBLIC_KEY }) : fail(503, 'Push no configurado');
  const a = await auth(event); if (a.error) return a.error;
  const b = parse(event) || {};
  if (event.httpMethod === 'DELETE') { await db().from('push_subscriptions').delete().eq('endpoint', b.endpoint || '').eq('member_id', a.member.id); return json(200, { ok: true }); }
  const s = b.subscription || {};
  if (!s.endpoint || !s.keys || !s.keys.p256dh || !s.keys.auth) return fail(400, 'Suscripción inválida');
  const { error } = await db().from('push_subscriptions').upsert({ endpoint: s.endpoint, member_id: a.member.id, p256dh: s.keys.p256dh, auth: s.keys.auth }, { onConflict: 'endpoint' });
  return error ? fail(500, error.message) : json(200, { ok: true });
};
