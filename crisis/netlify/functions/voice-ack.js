/* Twilio llama acá cuando la persona marca un número durante la llamada automática. */
const { db, readAckToken, saveAck, ACK } = require('../lib/common');
const twilio = require('twilio');
const DIG = { 1: 'recibido', 2: 'camino', 3: 'sitio', 4: 'nodisp' };
const say = t => ({ statusCode: 200, headers: { 'Content-Type': 'text/xml' }, body: `<Response><Say language="${process.env.VOICE_LANGUAGE || 'es-MX'}">${t}</Say></Response>` });

exports.handler = async event => {
  const raw = event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString() : (event.body || '');
  const params = Object.fromEntries(new URLSearchParams(raw));
  const sig = (event.headers || {})['x-twilio-signature'];
  if (!twilio.validateRequest(process.env.TWILIO_AUTH_TOKEN || '', sig || '', event.rawUrl, params)) return { statusCode: 403, body: 'firma inválida' };
  const tok = readAckToken((event.queryStringParameters || {}).t), st = DIG[params.Digits];
  if (!tok || !st) return say('No entendí la opción. La sala de crisis va a volver a llamar.');
  const { data: m } = await db().from('members').select('*').eq('id', tok.memberId).maybeSingle();
  if (!m) return say('No encontramos su registro.');
  await saveAck(tok.alertId, m, st, 'llamada');
  return say(`Registrado: ${ACK[st]}. Gracias.`);
};
