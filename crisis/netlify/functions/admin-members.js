/* Alta, edición y baja de personas del PEC (solo administradores). Crea la cuenta de acceso con su
   email: la persona entra con el código que le llega por email y después registra su huella.
   POST { action: 'create' | 'update' | 'deactivate' | 'reactivate', member } */
const { db, auth, parse, json, fail, uid } = require('../lib/common');

exports.handler = async event => {
  if (event.httpMethod !== 'POST') return fail(405, 'Usá POST');
  const a = await auth(event); if (a.error) return a.error;
  if (!a.member.admin) return fail(403, 'Solo administradores');
  const { action, member: m = {} } = parse(event) || {};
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
      return json(200, { ok: true, id });
    }
    const { data: cur } = await db().from('members').select('*').eq('id', m.id || '').maybeSingle();
    if (!cur) return fail(404, 'Persona inexistente');
    if (action === 'update') {
      if (cur.id === a.member.id && !row.admin) return fail(400, 'No podés quitarte tu propio rol de administrador');
      const upd = Object.assign({}, row);
      if (email && email !== cur.email) { upd.email = email; upd.user_id = await userFor(email); }
      const { error } = await db().from('members').update(upd).eq('id', cur.id);
      if (error) return fail(400, error.message);
      return json(200, { ok: true });
    }
    if (action === 'deactivate' || action === 'reactivate') {
      if (cur.id === a.member.id) return fail(400, 'No podés darte de baja a vos mismo');
      await db().from('members').update({ active: action === 'reactivate' }).eq('id', cur.id);
      if (action === 'deactivate') { await db().from('passkeys').delete().eq('member_id', cur.id); await db().from('push_subscriptions').delete().eq('member_id', cur.id); if (cur.user_id) await db().auth.admin.signOut(cur.user_id).catch(() => {}); }
      await db().from('log').insert({ id: uid('l'), ts: Date.now(), who: a.member.name, text: `${action === 'deactivate' ? 'Baja' : 'Reactivación'} en el PEC: ${cur.name}` });
      return json(200, { ok: true });
    }
    return fail(400, 'Acción desconocida');
  } catch (e) { return fail(400, e.message); }
};
