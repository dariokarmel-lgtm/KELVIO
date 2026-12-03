/* La app llama acá después de guardar una alerta: manda push + SMS (+ WhatsApp) a los destinatarios.
   POST { alertId, onlyPending }  ·  Authorization: Bearer <sesión de Supabase> */
const { auth, parse, json, fail, db } = require('../lib/common');
const { dispatchAlert } = require('../lib/notify');

exports.handler = async event => {
  if (event.httpMethod !== 'POST') return fail(405, 'Usá POST');
  const a = await auth(event); if (a.error) return a.error;
  const b = parse(event); if (!b || !b.alertId) return fail(400, 'Falta alertId');
  // La alerta puede tardar un instante en llegar si el teléfono la guardó recién.
  let al = null;
  for (let i = 0; i < 4 && !al; i++) {
    ({ data: al } = await db().from('alerts').select('id, from_member').eq('id', b.alertId).maybeSingle());
    if (!al) await new Promise(r => setTimeout(r, 700));
  }
  if (!al) return fail(404, 'Alerta inexistente');
  if (al.from_member !== a.member.id && !a.coord) return fail(403, 'Solo quien envió la alerta o la coordinación puede reenviarla');
  try {
    const r = await dispatchAlert(b.alertId, { round: b.onlyPending ? 2 : 1, onlyPending: !!b.onlyPending, event });
    return json(200, r);
  } catch (e) { return fail(500, e.message); }
};
