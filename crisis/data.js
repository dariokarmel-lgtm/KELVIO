/* PEC · capa de datos.
   - Modo demo (config.js vacío): todo en localStorage, sincroniza entre pestañas.
   - Modo nube (config.js con Supabase): cada colección es una tabla. La app sigue trabajando
     con un único objeto S; al guardar se calcula qué filas cambiaron y solo esas se envían.
     Los cambios de los demás llegan por Supabase Realtime. Sin señal, los cambios quedan en
     una cola local y se mandan al volver la conexión (importante para los equipos en el campo). */
window.PECData = (() => {
  const CFG = window.PEC_CONFIG || {};
  const cloud = !!(CFG.supabaseUrl && CFG.supabaseAnonKey && window.supabase);
  const LKEY = 'pec.v2', QKEY = 'pec.queue', CKEY = 'pec.cache';
  const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };

  /* ---------- Modo demo ---------- */
  if (!cloud) {
    return {
      mode: 'local', sb: null,
      async init(onChange) {
        let d = null; try { d = JSON.parse(ls.get(LKEY)); } catch (e) {}
        const S = d && d.v === 2 ? d : window.PEC_SEED();
        window.addEventListener('storage', e => { if (e.key === LKEY) { try { onChange(JSON.parse(e.newValue)); } catch (x) {} } });
        return S;
      },
      save(S) { S.updatedAt = Date.now(); ls.set(LKEY, JSON.stringify(S)); return Promise.resolve(); },
      empty: () => window.PEC_SEED(),
      status: () => ({ online: true, pending: 0 })
    };
  }

  /* ---------- Modo nube ---------- */
  const sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  const F = (js, db) => [js, db || js];
  // Orden = padres antes que hijos (para insertar); al borrar se recorre al revés.
  const T = {
    crisis_state: { f: [F('id'), F('active'), F('title'), F('level'), F('phase'), F('start', 'start_at')], d: { active: false, title: '', level: 0, phase: 'act', start: 0 },
      rows: S => [Object.assign({ id: 1 }, S.crisis)] },
    areas: { f: [F('id'), F('sort'), F('name'), F('full', 'full_name'), F('lead'), F('phone'), F('mission'), F('resp')], d: { lead: '', phone: '', mission: '', resp: [] },
      rows: S => S.areas.map((a, i) => Object.assign({}, a, { sort: i })) },
    checklist_items: { f: [F('id'), F('area', 'area_id'), F('sort'), F('phase'), F('text'), F('done'), F('by', 'done_by'), F('at', 'done_at')], d: { done: false, by: '', at: 0 },
      rows: S => S.areas.flatMap(a => a.checklist.map((c, i) => Object.assign({}, c, { area: a.id, sort: i }))) },
    members: { f: [F('id'), F('userId', 'user_id'), F('email'), F('name'), F('area'), F('team'), F('st'), F('stAt', 'st_at'), F('loc'), F('phone'), F('role'), F('mesa'), F('admin'), F('active')],
      d: { team: 'sala', st: 'disponible', stAt: 0, loc: '', phone: '', role: '', mesa: false, admin: false, active: true }, rows: S => S.members },
    items: { f: [F('id'), F('ts'), F('updatedAt', 'updated_at'), F('source'), F('pri'), F('status'), F('ver'), F('title'), F('detail'), F('reporter'), F('contact'), F('location'), F('areas'), F('decide')],
      d: { source: 'Otro', pri: 3, status: 'nuevo', ver: 'sin', detail: '', reporter: '', contact: '', location: '', areas: [], decide: false }, rows: S => S.items },
    item_notes: { f: [F('id'), F('item', 'item_id'), F('ts'), F('by', 'by_name'), F('text')], d: { by: '' },
      rows: S => S.items.flatMap(it => it.notes.map(n => Object.assign({}, n, { item: it.id }))) },
    tasks: { f: [F('id'), F('area'), F('text'), F('done'), F('ts'), F('from', 'from_item')], d: { done: false, from: '' }, rows: S => S.tasks },
    decisions: { f: [F('id'), F('ts'), F('text'), F('why'), F('by', 'by_name'), F('areas')], d: { why: '', by: '', areas: [] }, rows: S => S.decisions },
    messages: { f: [F('id'), F('ch'), F('ts'), F('from', 'from_member'), F('fromName', 'from_name'), F('text'), F('urgent'), F('kind'), F('item'), F('loc')],
      d: { fromName: '', urgent: false, kind: 'msg', item: '', loc: '' }, rows: S => S.messages },
    alerts: { f: [F('id'), F('ts'), F('from', 'from_member'), F('type'), F('target'), F('needAck', 'need_ack'), F('renotify'), F('title'), F('text')],
      d: { needAck: true, renotify: 0, text: '' }, rows: S => S.alerts },
    alert_acks: { f: [F('id'), F('alert', 'alert_id'), F('member', 'member_id'), F('st'), F('ts')], d: {},
      rows: S => S.alerts.flatMap(a => Object.entries(a.acks || {}).map(([m, k]) => ({ id: a.id + ':' + m, alert: a.id, member: m, st: k.st, ts: k.ts }))) },
    log: { f: [F('id'), F('ts'), F('who'), F('text')], d: { who: '' }, rows: S => S.log }
  };
  const ORDER = Object.keys(T);
  const pick = (t, r) => { const o = {}; T[t].f.forEach(([js]) => { const v = r[js]; o[js] = v === undefined || v === null ? (T[t].d[js] !== undefined ? T[t].d[js] : null) : v; }); return o; };
  const toDb = (t, r) => { const o = {}; T[t].f.forEach(([js, db]) => { o[db] = r[js]; }); return o; };
  const fromDb = (t, r) => { const o = {}; T[t].f.forEach(([js, db]) => { o[js] = r[db]; }); return pick(t, o); };

  const rows = {}, known = {}; ORDER.forEach(t => { rows[t] = new Map(); known[t] = new Set(); });  // known: ids que existen en el servidor
  let queue = []; try { queue = JSON.parse(ls.get(QKEY)) || []; } catch (e) { queue = []; }
  let onChange = () => {}, onStatus = () => {}, onError = () => {};
  let online = navigator.onLine !== false, flushing = null, rebuildTimer = null, channel = null, started = false;

  const byTs = (a, b) => a.ts - b.ts;
  const group = (list, k) => list.reduce((g, r) => { (g[r[k]] = g[r[k]] || []).push(r); return g; }, {});
  const strip = (r, ...ks) => { const o = Object.assign({}, r); ks.forEach(k => delete o[k]); return o; };
  function buildS() {
    const R = t => [...rows[t].values()].map(r => JSON.parse(JSON.stringify(r)));  // copia: la app muta S libremente
    const cs = rows.crisis_state.get('1') || pick('crisis_state', { id: 1 });
    const checks = group(R('checklist_items'), 'area'), notes = group(R('item_notes'), 'item'), acks = group(R('alert_acks'), 'alert');
    return {
      v: 2,
      crisis: strip(cs, 'id'),
      areas: R('areas').sort((a, b) => a.sort - b.sort).map(a => Object.assign(strip(a, 'sort'), { checklist: (checks[a.id] || []).sort((x, y) => x.sort - y.sort).map(c => strip(c, 'area', 'sort')) })),
      members: R('members').sort((a, b) => a.name.localeCompare(b.name)),
      items: R('items').sort(byTs).map(i => Object.assign({}, i, { notes: (notes[i.id] || []).sort(byTs).map(n => strip(n, 'item')) })),
      tasks: R('tasks').sort(byTs), decisions: R('decisions').sort(byTs), messages: R('messages').sort(byTs), log: R('log').sort(byTs),
      alerts: R('alerts').sort(byTs).map(a => Object.assign({}, a, { acks: Object.fromEntries((acks[a.id] || []).map(k => [k.member, { st: k.st, ts: k.ts }])) }))
    };
  }
  function persistCache() { try { ls.set(CKEY, JSON.stringify(Object.fromEntries(ORDER.map(t => [t, { rows: [...rows[t].values()], known: [...known[t]] }])))); } catch (e) {} }
  function changed() { clearTimeout(rebuildTimer); rebuildTimer = setTimeout(() => { persistCache(); onChange(buildS()); }, 60); }
  const status = () => ({ online, pending: queue.length });
  const emitStatus = () => onStatus(status());

  async function fetchAll() {
    const q = t => {
      let r = sb.from(t).select('*');
      if (t === 'messages' || t === 'log') r = r.order('ts', { ascending: false }).limit(t === 'log' ? 3000 : 1500);
      return r;
    };
    const res = await Promise.all(ORDER.map(t => q(t)));
    res.forEach((r, i) => { if (r.error) throw r.error; });
    ORDER.forEach((t, i) => {
      const pend = new Set(queue.filter(o => o.t === t).map(o => o.id));
      const keep = new Map([...rows[t]].filter(([id]) => pend.has(id)));
      rows[t] = new Map(res[i].data.map(r => { const x = fromDb(t, r); return [String(x.id), x]; }));
      known[t] = new Set(rows[t].keys());
      keep.forEach((v, id) => rows[t].set(id, v));  // lo que todavía no se envió manda sobre lo del servidor
    });
  }
  function loadCache() {
    try { const c = JSON.parse(ls.get(CKEY)); if (c) ORDER.forEach(t => { const x = c[t] || { rows: [], known: [] }; rows[t] = new Map(x.rows.map(r => [String(r.id), r])); known[t] = new Set(x.known); }); return !!c; } catch (e) { return false; }
  }
  function enqueue(op) { queue = queue.filter(o => !(o.t === op.t && o.id === op.id)); queue.push(op); ls.set(QKEY, JSON.stringify(queue)); }
  const isNetErr = e => !navigator.onLine || /fetch|network|Load failed|timeout/i.test(String(e && (e.message || e)));

  /* Las filas que ya existen en el servidor se ACTUALIZAN (update) y las nuevas se INSERTAN.
     No se usa upsert porque Postgres exige el permiso de insertar también en ese caso, y un
     miembro común puede editar su estado o un checklist pero no crear filas en esas tablas. */
  async function sendBatch(t, ops, kind) {
    const key = o => t === 'crisis_state' ? 1 : o.id;
    if (kind === 'del') return sb.from(t).delete().in('id', ops.map(key));
    if (kind === 'ins') return sb.from(t).insert(ops.map(o => toDb(t, o.r)));
    for (let i = 0; i < ops.length; i += 8) {
      const res = await Promise.all(ops.slice(i, i + 8).map(o => { const d = toDb(t, o.r); delete d.id; return sb.from(t).update(d).eq('id', key(o)).select('id'); }));
      for (const r of res) {
        if (r.error) return r;
        if (!r.data || !r.data.length) return { error: { message: 'row-level security: sin permiso o fila inexistente' } };
      }
    }
    return { error: null };
  }
  async function flush() {
    if (flushing) return flushing;
    flushing = (async () => {
      while (queue.length) {
        const up = queue.filter(o => o.op === 'up' && T[o.t]), del = queue.filter(o => o.op === 'del' && T[o.t]);
        if (!up.length && !del.length) { queue = []; ls.set(QKEY, '[]'); break; }
        let t, kind, batch;
        if (up.length) {
          t = ORDER.find(x => up.some(o => o.t === x));
          const ins = up.filter(o => o.t === t && !known[t].has(o.id));
          kind = ins.length ? 'ins' : 'upd'; batch = ins.length ? ins : up.filter(o => o.t === t);
        } else { t = [...ORDER].reverse().find(x => del.some(o => o.t === x)); kind = 'del'; batch = del.filter(o => o.t === t); }
        let error = null;
        try { ({ error } = await sendBatch(t, batch, kind)); } catch (e) { error = e; }
        if (error && isNetErr(error)) { online = false; emitStatus(); return false; }
        online = true;
        if (error && error.code === '23505' && kind === 'ins') { batch.forEach(o => known[t].add(o.id)); continue; }  // ya existía: va como update
        const sent = new Set(batch);
        queue = queue.filter(o => !sent.has(o)); ls.set(QKEY, JSON.stringify(queue));
        if (!error) batch.forEach(o => kind === 'del' ? known[t].delete(o.id) : known[t].add(o.id));
        else {
          onError(/row-level security|permission|administrador/i.test(error.message || '') ? 'No tenés permiso para ese cambio. Se deshizo.' : 'No se pudo guardar un cambio: ' + (error.message || error));
          try { const r = await sb.from(t).select('*'); if (!r.error) { rows[t] = new Map(r.data.map(x => { const y = fromDb(t, x); return [String(y.id), y]; })); known[t] = new Set(rows[t].keys()); changed(); } } catch (e) {}
        }
      }
      emitStatus(); return true;
    })();
    try { return await flushing; } finally { flushing = null; }
  }

  function subscribe() {
    if (channel) sb.removeChannel(channel);
    let first = true;
    channel = sb.channel('pec-db').on('postgres_changes', { event: '*', schema: 'public' }, p => {
      const t = p.table; if (!T[t]) return;
      if (p.eventType === 'DELETE') { const id = String(p.old && p.old.id); known[t].delete(id); if (!queue.some(o => o.t === t && o.id === id)) rows[t].delete(id); }
      else { const r = fromDb(t, p.new), id = String(r.id); known[t].add(id); if (!queue.some(o => o.t === t && o.id === id)) rows[t].set(id, r); }
      changed();
    }).subscribe(st => {
      if (st === 'SUBSCRIBED') { online = true; emitStatus(); if (!first) resync(); first = false; }
      if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT' || st === 'CLOSED') { online = false; emitStatus(); }
    });
  }
  async function resync() { try { await flush(); await fetchAll(); online = true; changed(); } catch (e) { if (isNetErr(e)) online = false; } emitStatus(); }

  return {
    mode: 'cloud', sb,
    async init(change, stat, err) {
      onChange = change || onChange; onStatus = stat || onStatus; onError = err || onError;
      try { await fetchAll(); persistCache(); }
      catch (e) { if (!loadCache()) throw e; online = false; }   // sin señal: arrancar con lo último que se vio
      if (!started) {
        started = true; subscribe();
        window.addEventListener('online', resync);
        window.addEventListener('offline', () => { online = false; emitStatus(); });
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') resync(); });
        setInterval(() => { if (queue.length) flush(); }, 15000);
      }
      flush(); emitStatus();
      return buildS();
    },
    save(S) {
      ORDER.forEach(t => {
        const seen = new Set();
        T[t].rows(S).forEach(r0 => {
          const r = pick(t, r0), id = String(r.id); seen.add(id);
          if (JSON.stringify(rows[t].get(id)) !== JSON.stringify(r)) { rows[t].set(id, r); enqueue({ t, op: 'up', id, r }); }
        });
        [...rows[t].keys()].forEach(id => { if (!seen.has(id)) { rows[t].delete(id); enqueue({ t, op: 'del', id }); } });
      });
      persistCache(); emitStatus();
      return flush();
    },
    empty() { const s = window.PEC_SEED(); return { v: 2, crisis: { active: false, title: '', level: 0, phase: 'act', start: 0 }, areas: s.areas, members: [], items: [], tasks: [], decisions: [], messages: [], alerts: [], log: [] }; },
    clearLocal() { [QKEY, CKEY].forEach(k => ls.del(k)); ORDER.forEach(t => { rows[t].clear(); known[t].clear(); }); queue = []; },
    status
  };
})();
