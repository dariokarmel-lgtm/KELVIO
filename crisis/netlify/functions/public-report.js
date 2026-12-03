/* Formulario público del sitio → cola del Control Room. Límite: 5 envíos cada 10 minutos por IP. */
const crypto = require('crypto');
const { db, parse, json, fail, uid, header } = require('../lib/common');

exports.handler = async event => {
  if (event.httpMethod !== 'POST') return fail(405, 'Usá POST');
  const b = parse(event) || {};
  if (b.website) return json(200, { ok: true });   // campo trampa para bots
  const what = String(b.what || '').trim().slice(0, 2000);
  if (what.length < 5) return fail(400, 'Contanos qué pasó');
  const ip = header(event, 'x-nf-client-connection-ip') || header(event, 'x-forwarded-for').split(',')[0] || 'x';
  const ipHash = crypto.createHash('sha256').update(ip + (process.env.ACK_SECRET || '')).digest('hex').slice(0, 32), now = Date.now();
  const { count } = await db().from('public_report_rl').select('*', { count: 'exact', head: true }).eq('ip_hash', ipHash).gt('ts', now - 600e3);
  if (count >= 5) return fail(429, 'Recibimos varios reportes desde tu conexión. Esperá unos minutos o llamá a la línea de crisis.');
  await db().from('public_report_rl').insert({ ip_hash: ipHash, ts: now });
  await db().from('public_report_rl').delete().lt('ts', now - 864e5);
  const pri = [1, 2, 3].includes(+b.pri) ? +b.pri : 3, title = what.length > 90 ? what.slice(0, 87) + '…' : what;
  const { error } = await db().from('items').insert({ id: uid('i'), ts: now, updated_at: now, source: 'Comunidad (web)', pri, status: 'nuevo', ver: 'sin', title, detail: what,
    reporter: 'Formulario web: ' + String(b.name || '').trim().slice(0, 120), contact: String(b.phone || '').trim().slice(0, 40), location: String(b.where || '').trim().slice(0, 200), areas: [], decide: false });
  if (error) return fail(500, 'No se pudo registrar. Llamá a la línea de crisis.');
  await db().from('log').insert({ id: uid('l'), ts: now, who: 'Sitio público', text: `Nueva entrada P${pri} desde el sitio: ${title}` });
  return json(200, { ok: true });
};
