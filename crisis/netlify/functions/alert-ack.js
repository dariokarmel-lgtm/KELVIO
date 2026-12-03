/* Confirmación de una alerta sin abrir sesión: desde el link del SMS/WhatsApp (ack.html) o desde
   los botones de la notificación push. El link lleva una firma HMAC por alerta y persona.
   GET ?t=TOKEN  → datos de la alerta  ·  POST { t, st } → guarda la respuesta */
const { db, json, fail, parse, readAckToken, ACK, ALT, saveAck } = require('../lib/common');

exports.handler = async event => {
  const t = event.httpMethod === 'GET' ? (event.queryStringParameters || {}).t : (parse(event) || {}).t;
  const tok = readAckToken(t); if (!tok) return fail(400, 'Link inválido o incompleto');
  const [{ data: al }, { data: m }] = await Promise.all([
    db().from('alerts').select('*').eq('id', tok.alertId).maybeSingle(),
    db().from('members').select('*').eq('id', tok.memberId).maybeSingle()
  ]);
  if (!al || !m || !m.active) return fail(404, 'Esta alerta ya no existe');
  if (event.httpMethod === 'GET') {
    const { data: k } = await db().from('alert_acks').select('st, ts').eq('id', `${al.id}:${m.id}`).maybeSingle();
    return json(200, { name: m.name, type: al.type, typeName: ALT[al.type], title: al.title, text: al.text, ts: al.ts, needAck: al.need_ack, current: k || null });
  }
  if (event.httpMethod !== 'POST') return fail(405, 'Método no permitido');
  const st = (parse(event) || {}).st;
  if (!ACK[st]) return fail(400, 'Respuesta inválida');
  if (Date.now() - al.ts > 7 * 864e5) return fail(410, 'Esta alerta ya venció');
  try { await saveAck(al.id, m, st, 'link'); } catch (e) { return fail(500, e.message); }
  return json(200, { ok: true, st, label: ACK[st] });
};
