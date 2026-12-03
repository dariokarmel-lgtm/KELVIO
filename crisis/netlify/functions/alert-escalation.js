/* Se ejecuta solo cada minuto (netlify.toml). Si alguien no respondió una alerta urgente o de
   activación en ESCALATE_MINUTES (5 por defecto), se le manda SMS otra vez y, si ALERT_VOICE=1,
   una llamada automática. Hay un solo reenvío automático por alerta; después la sala decide. */
const { db } = require('../lib/common');
const { dispatchAlert } = require('../lib/notify');

exports.handler = async () => {
  const wait = (+process.env.ESCALATE_MINUTES || 5) * 60000, now = Date.now();
  const { data: alerts } = await db().from('alerts').select('id, ts, type').eq('need_ack', true).neq('type', 'info')
    .lt('ts', now - wait).gt('ts', now - 2 * 3600e3);
  const out = [];
  for (const al of alerts || []) {
    const { data: done } = await db().from('alert_dispatch').select('id').eq('alert_id', al.id).gte('round', 2).limit(1);
    if (done && done.length) continue;
    try { out.push(await dispatchAlert(al.id, { round: 2, onlyPending: true })); } catch (e) { out.push({ alert: al.id, error: e.message }); }
  }
  return { statusCode: 200, body: JSON.stringify(out) };
};
