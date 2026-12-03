/* Puente SMS ⇄ app (webhook de Twilio "A message comes in"). Sirve para quien se queda sin datos
   móviles o sin la app: con señal de celular básica sigue conectado con la sala.
   - "1".."4"  → responde la última alerta pendiente (1 Recibido, 2 En camino, 3 En posición, 4 No disponible)
   - "AYUDA" / "SOS" (+ texto opcional) → pedido de apoyo: entrada P1 al Control Room y alerta a la sala
   - cualquier otro texto → se publica en el canal de su equipo (Sala o Campo) como mensaje por SMS */
const twilio = require('twilio');
const { db, uid, phoneTail, inTarget, saveAck, ACK } = require('../lib/common');
const { dispatchAlert } = require('../lib/notify');
const DIG = { 1: 'recibido', 2: 'camino', 3: 'sitio', 4: 'nodisp' };
const xml = s => String(s).replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]));
const reply = t => ({ statusCode: 200, headers: { 'Content-Type': 'text/xml' }, body: `<Response>${t ? `<Message>${xml(t)}</Message>` : ''}</Response>` });

exports.handler = async event => {
  const raw = event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString() : (event.body || '');
  const p = Object.fromEntries(new URLSearchParams(raw));
  if (!twilio.validateRequest(process.env.TWILIO_AUTH_TOKEN || '', (event.headers || {})['x-twilio-signature'] || '', event.rawUrl, p)) return { statusCode: 403, body: 'firma inválida' };
  const from = String(p.From || '').replace(/^whatsapp:/, ''), body = String(p.Body || '').trim(), via = String(p.From || '').startsWith('whatsapp:') ? 'WhatsApp' : 'SMS';
  const { data: members } = await db().from('members').select('*').eq('active', true);
  const m = (members || []).find(x => x.phone && phoneTail(x.phone) === phoneTail(from));
  if (!m) return reply('PEC: este número no está registrado en el padrón. Si es una emergencia llamá al 911.');
  const now = Date.now();

  if (DIG[body]) {
    const [{ data: alerts }, { data: acks }] = await Promise.all([
      db().from('alerts').select('*').eq('need_ack', true).gt('ts', now - 864e5).order('ts', { ascending: false }),
      db().from('alert_acks').select('alert_id').eq('member_id', m.id)
    ]);
    const done = new Set((acks || []).map(a => a.alert_id));
    const al = (alerts || []).find(a => inTarget(m, a.target) && !done.has(a.id)) || (alerts || []).find(a => inTarget(m, a.target));
    if (!al) return reply('PEC: no tenés alertas pendientes.');
    await saveAck(al.id, m, DIG[body], via);
    return reply(`PEC: registrado "${ACK[DIG[body]]}" para «${al.title}».`);
  }

  const sos = /^(ayuda|sos|apoyo)\b/i.exec(body);
  if (sos) {
    const extra = body.slice(sos[0].length).trim(), itemId = uid('i'), alertId = uid('a');
    await db().from('members').update({ st: 'apoyo', st_at: now }).eq('id', m.id);
    await db().from('items').insert({ id: itemId, ts: now, updated_at: now, source: 'Equipo en campo', pri: 1, status: 'asignado', ver: 'ok',
      title: `Pedido de apoyo por ${via}: ${m.name}`, detail: extra || `Pedido de apoyo enviado por ${via}.`, reporter: m.name, contact: m.phone, location: extra || m.loc, areas: ['control', 'seguridad'] });
    await db().from('messages').insert({ id: uid('m'), ch: 'campo', ts: now, from_member: m.id, text: `Necesito apoyo${extra ? ': ' + extra : ''} (por ${via})`, urgent: true, kind: 'sos', item: itemId, loc: m.loc });
    await db().from('alerts').insert({ id: alertId, ts: now, from_member: m.id, type: 'urgente', target: 'sala', need_ack: true, title: `${m.name} pide apoyo`, text: `${extra || m.loc || 'Sin ubicación'} · Tel. ${m.phone} · por ${via}` });
    await db().from('log').insert({ id: uid('l'), ts: now, who: m.name, text: `Pedido de apoyo por ${via}${extra ? ': ' + extra : ''}` });
    try { await dispatchAlert(alertId, { event }); } catch (e) {}
    return reply('PEC: la sala de crisis recibió tu pedido de apoyo. Si podés, mandá dónde estás. Si hay riesgo de vida llamá al 911.');
  }

  if (!body) return reply('');
  await db().from('messages').insert({ id: uid('m'), ch: m.team === 'campo' ? 'campo' : 'sala', ts: now, from_member: m.id, text: body, urgent: false, kind: 'sms', item: '', loc: '' });
  return reply(process.env.SMS_SILENT_ACK ? '' : 'PEC: mensaje recibido en la sala.');
};
