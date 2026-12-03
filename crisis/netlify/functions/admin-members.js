/* Alta, edición y baja de personas del PEC (solo administradores, con sesión verificada por huella).
   Crea la cuenta de acceso con su email y un CÓDIGO DE ACTIVACIÓN de un solo uso (vence en 7 días):
   el administrador se lo da a la persona en mano o por teléfono. Para entrar la primera vez hacen
   falta las dos cosas: el código que llega por email y el código de activación; después, la huella.
   POST { action: 'create' | 'update' | 'deactivate' | 'reactivate' | 'reset' | 'access-log', member } */
const { db, auth, parse, json, fail, uid, accessLog, clientInfo } = require('../lib/common');

async function issueCode(memberId) {
  const { data, error } = await db().rpc('pec_issue_enroll_code', { p_member: memberId });
  if (error) throw error; return data;
}
// Corta todo acceso de una persona: sesiones verificadas, huellas y avisos push en sus teléfonos.
async function cutAccess(memberId) {
  await db().from('verified_sessions').delete().eq('member_id', memberId);
  await db().from('passkeys').delete().eq('member_id', memberId);
  await db().from('push_subscriptions').delete().eq('member_id', memberId);
}

exports.handler = async event => {
  if (event.httpMethod !== 'POST') return fail(405, 'Usá POST');
  const a = await auth(event); if (a.error) return a.error;
  if (!a.member.admin) return fail(403, 'Solo administradores');
  const { action, member: m = {}, limit } = parse(event) || {};
  if (action === 'access-log') {
    const { data } = await db().from('access_log').select('ts, member_id, event, detail').order('ts', { ascending: false }).limit(Math.min(Number(limit) || 60, 300));
    return json(200, { entries: data || [] });
  }
  const email = String(m.email || '').trim().toLowerCase();
  const row = { name: String(m.name || '').trim(), area: m.area, team: m.team === 'campo' ? 'campo' : 'sala', phone: String(m.phone || '').trim(), role: String(m.role || '').trim(), mesa: !!m.mesa, admin: !!m.admin };
  async function userFor(mail) {
    if (!/^\S+@\S+\.\S+$/.test(mail)) throw new Error('Email inválido');
    const c = await db().auth.admin.createUser({ email: mail, email_confirm: true });
    if (c.data && c.data.user) return c.data.user.id;
    // Ya existía: buscarlo.
    for (let page = 1; page < 50; page++) {
      const { data } = await db().auth.admin.listUsers({ page, perPage: 200 });
      const u = data.users.find(x => (x.email || '').toLowerCase() === mail); if (u) return u.id;
      if (data.users.length < 200) break;
    }
    throw new Error(c.error ? c.error.message : 'No se pudo crear la cuenta');
  }
  try {
    if (action === 'create') {
      if (!row.name || !row.area) return fail(400, 'Faltan nombre o área');
      const userId = email ? await userFor(email) : null, id = m.id || uid('m');   // sin email: solo recibe SMS, no entra a la app
      const { error } = await db().from('members').insert(Object.assign({ id, user_id: userId, email: email || null, st: 'disponible', st_at: Date.now(), active: true }, row));
      if (error) return fail(400, /duplicate|unique/i.test(error.message) ? 'Ese email ya está en el padrón' : error.message);
      await db().from('log').insert({ id: uid('l'), ts: Date.now(), who: a.member.name, text: `Alta en el PEC: ${row.name}${row.mesa ? ' (Mesa Directiva)' : ''}` });
      const code = email ? await issueCode(id) : null;
      if (code) await accessLog(id, 'code', 'Código de activación emitido por ' + a.member.name);
      return json(200, { ok: true, id, code });
    }
    const { data: cur } = await db().from('members').select('*').eq('id', m.id || '').maybeSingle();
    if (!cur) return fail(404, 'Persona inexistente');
    if (action === 'update') {
      if (cur.id === a.member.id && !row.admin) return fail(400, 'No podés quitarte tu propio rol de administrador');
      const upd = Object.assign({}, row);
      const newEmail = email && email !== cur.email;
      if (newEmail) { upd.email = email; upd.user_id = await userFor(email); }
      const { error } = await db().from('members').update(upd).eq('id', cur.id);
      if (error) return fail(400, error.message);
      // Cambio de email = cuenta nueva: se cortan los accesos anteriores y se emite un código nuevo.
      if (newEmail) { await cutAccess(cur.id); await accessLog(cur.id, 'reset', `Email cambiado por ${a.member.name}`); return json(200, { ok: true, code: await issueCode(cur.id) }); }
      return json(200, { ok: true });
    }
    if (action === 'deactivate' || action === 'reactivate') {
      if (cur.id === a.member.id) return fail(400, 'No podés darte de baja a vos mismo');
      await db().from('members').update({ active: action === 'reactivate' }).eq('id', cur.id);
      if (action === 'deactivate') { await cutAccess(cur.id); await db().from('enroll_codes').delete().eq('member_id', cur.id); }
      await accessLog(cur.id, action === 'deactivate' ? 'deactivated' : 'reactivated', 'Por ' + a.member.name);
      await db().from('log').insert({ id: uid('l'), ts: Date.now(), who: a.member.name, text: `${action === 'deactivate' ? 'Baja' : 'Reactivación'} en el PEC: ${cur.name}` });
      // Al reactivar no recupera huellas viejas: entra de nuevo con un código de activación.
      return json(200, { ok: true, code: action === 'reactivate' && cur.user_id ? await issueCode(cur.id) : null });
    }
    if (action === 'reset') {
      // Teléfono perdido, robado o cambiado: borra sus huellas y sesiones, y emite un código nuevo.
      if (!cur.active) return fail(400, 'Primero reactivá a la persona');
      if (!cur.user_id) return fail(400, 'Esta persona no tiene email: solo recibe SMS, no entra a la app');
      await cutAccess(cur.id);
      const code = await issueCode(cur.id);
      await accessLog(cur.id, 'reset', `Acceso restablecido por ${a.member.name} · ${clientInfo(event)}`);
      await db().from('log').insert({ id: uid('l'), ts: Date.now(), who: a.member.name, text: `Restableció el acceso de ${cur.name}` });
      return json(200, { ok: true, code });
    }
    return fail(400, 'Acción desconocida');
  } catch (e) { return fail(400, e.message); }
};
