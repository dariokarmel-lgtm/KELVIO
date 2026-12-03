/* Envío de avisos fuera de la app: push (PWA), SMS, WhatsApp y llamada (Twilio). */
const { db, normalizePhone, ackToken, inTarget, ALT, siteUrl } = require('./common');

let _tw = null;
function twilio() {
  if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_AUTH_TOKEN) return null;
  if (!_tw) _tw = require('twilio')(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
  return _tw;
}
let _wp = null;
function webpush() {
  if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) return null;
  if (!_wp) { _wp = require('web-push'); _wp.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:pec@example.org', process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY); }
  return _wp;
}
const on = v => /^(1|true|si|sí|yes)$/i.test(String(process.env[v] || ''));

async function sms(to, body) {
  const tw = twilio(), from = process.env.TWILIO_SMS_FROM, mss = process.env.TWILIO_MESSAGING_SERVICE_SID;
  if (!tw || (!from && !mss)) throw new Error('Twilio SMS no configurado');
  return tw.messages.create(Object.assign({ to, body }, mss ? { messagingServiceSid: mss } : { from }));
}
async function whatsapp(to, body) {
  const tw = twilio(), from = process.env.TWILIO_WHATSAPP_FROM;
  if (!tw || !from) throw new Error('Twilio WhatsApp no configurado');
  return tw.messages.create({ to: 'whatsapp:' + to, from: from.startsWith('whatsapp:') ? from : 'whatsapp:' + from, body });
}
const xml = s => String(s).replace(/[<>&'"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));
async function voice(to, text, gatherUrl) {
  const tw = twilio(), from = process.env.TWILIO_VOICE_FROM || process.env.TWILIO_SMS_FROM;
  if (!tw || !from) throw new Error('Twilio Voice no configurado');
  const lang = process.env.VOICE_LANGUAGE || 'es-MX';
  const say = `<Say language="${lang}">${xml(text)}</Say>`;
  const twiml = `<Response><Gather numDigits="1" timeout="8" action="${xml(gatherUrl)}">${say}<Say language="${lang}">Marque 1 si recibió, 2 si está en camino, 3 si está en posición, 4 si no está disponible.</Say></Gather>${say}</Response>`;
  return tw.calls.create({ to, from, twiml, timeout: 30 });
}
async function push(member, payload) {
  const wp = webpush(); if (!wp) throw new Error('Push no configurado (faltan claves VAPID)');
  const { data: subs } = await db().from('push_subscriptions').select('*').eq('member_id', member.id);
  if (!subs || !subs.length) throw new Error('sin dispositivo suscripto');
  let ok = 0, last = null;
  for (const s of subs) {
    try { await wp.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 3600, urgency: 'high' }); ok++; }
    catch (e) { last = e; if (e.statusCode === 404 || e.statusCode === 410) await db().from('push_subscriptions').delete().eq('endpoint', s.endpoint); }
  }
  if (!ok) throw last || new Error('push rechazado');
}

/* Envía una alerta a sus destinatarios. round 1: push + SMS (+ WhatsApp); round 2+: SMS de
   nuevo y llamada. onlyPending: solo a quienes todavía no respondieron. */
async function dispatchAlert(alertId, { round = 1, onlyPending = false, event } = {}) {
  const { data: al } = await db().from('alerts').select('*').eq('id', alertId).maybeSingle();
  if (!al) throw new Error('Alerta inexistente');
  const [{ data: members }, { data: acks }] = await Promise.all([
    db().from('members').select('*').eq('active', true),
    db().from('alert_acks').select('member_id').eq('alert_id', alertId)
  ]);
  const acked = new Set((acks || []).map(a => a.member_id));
  const targets = members.filter(m => inTarget(m, al.target) && m.id !== al.from_member && (!onlyPending || !acked.has(m.id)));
  const from = members.find(m => m.id === al.from_member);
  const site = siteUrl(event), urgent = al.type !== 'info';
  const head = `PEC ${ALT[al.type]}: ${al.title}`;
  const res = { alert: alertId, round, sent: 0, failed: 0, people: targets.length, channels: {} };
  const rows = [];
  const record = (m, channel, ok, err) => {
    rows.push({ alert_id: alertId, member_id: m.id, channel, round, ok, error: ok ? '' : String(err && (err.message || err)).slice(0, 300), ts: Date.now() });
    res.channels[channel] = res.channels[channel] || { ok: 0, fail: 0 }; res.channels[channel][ok ? 'ok' : 'fail']++;
    ok ? res.sent++ : res.failed++;
  };
  await Promise.all(targets.map(async m => {
    const t = ackToken(alertId, m.id), link = `${site}/ack.html?t=${t}`, phone = normalizePhone(m.phone);
    const body = `${head}${al.text ? '. ' + al.text : ''}${from ? ` (${from.name})` : ''}${al.need_ack ? `\nConfirmá: ${link}\nO respondé 1 Recibido, 2 En camino, 3 En posición, 4 No disponible.` : ''}`;
    const jobs = [];
    if (round === 1) jobs.push(['push', () => push(m, { title: head, body: al.text || 'Abrí la app del PEC.', tag: alertId, alert: alertId, needAck: al.need_ack, ackUrl: `${site}/.netlify/functions/alert-ack`, token: t, url: `${site}/#alertas`, urgent })]);
    if (urgent && phone && (round > 1 || !on('ALERT_SMS_ONLY_ON_ESCALATION'))) jobs.push(['sms', () => sms(phone, body)]);
    if (urgent && phone && round === 1 && on('ALERT_WHATSAPP')) jobs.push(['whatsapp', () => whatsapp(phone, body)]);
    if (urgent && phone && round > 1 && on('ALERT_VOICE') && al.need_ack) {
      jobs.push(['voice', () => voice(phone, `Alerta del P E C. ${ALT[al.type]}. ${al.title}. ${al.text || ''}`, `${site}/.netlify/functions/voice-ack?t=${t}`)]);
    }
    for (const [ch, fn] of jobs) { try { await fn(); record(m, ch, true); } catch (e) { record(m, ch, false, e); } }
  }));
  if (rows.length) await db().from('alert_dispatch').insert(rows);
  return res;
}

module.exports = { sms, whatsapp, voice, push, dispatchAlert, twilio, on };
