/* La sala manda un mensaje también por SMS a los integrantes de un canal (para quien no tiene datos
   o la app cerrada). Solo coordinación: Mesa Directiva, Control Room o administradores.
   POST { ch, text } */
const { auth, parse, json, fail, db, normalizePhone, inTarget } = require('../lib/common');
const { sms } = require('../lib/notify');

exports.handler = async event => {
  if (event.httpMethod !== 'POST') return fail(405, 'Usá POST');
  const a = await auth(event); if (a.error) return a.error;
  if (!a.coord) return fail(403, 'Solo la coordinación manda SMS masivos');
  const b = parse(event) || {}, text = String(b.text || '').trim().slice(0, 600);
  if (!b.ch || !text) return fail(400, 'Faltan canal o texto');
  const { data: members } = await db().from('members').select('*').eq('active', true);
  const to = members.filter(m => m.id !== a.member.id && inTarget(m, b.ch) && normalizePhone(m.phone));
  let ok = 0; const fails = [];
  await Promise.all(to.map(m => sms(normalizePhone(m.phone), `PEC · ${a.member.name}: ${text}\n(Respondé por SMS a este número y llega a la sala.)`).then(() => ok++, e => fails.push(m.name + ': ' + e.message))));
  return json(200, { ok, failed: fails.length, fails: fails.slice(0, 10), people: to.length });
};
