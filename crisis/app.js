/* PEC · Plan de Emergencia Comunitario. Sitio público + app interna: alertas con confirmación,
   mensajes por canal, equipos de sala y de campo, Control Room, áreas, decisiones y bitácora.
   Datos en localStorage (se sincronizan entre pestañas); ver README para la base compartida. */
{
const KEY = 'pec.v2', DEVKEY = 'pec.device';
const PRI = { 1: { l: 'Crítica', sla: 5 }, 2: { l: 'Alta', sla: 15 }, 3: { l: 'Media', sla: 60 }, 4: { l: 'Baja', sla: 0 } };
const ST = { nuevo: 'Nuevo', verificando: 'Verificando', asignado: 'Asignado', curso: 'En curso', resuelto: 'Resuelto', descartado: 'Descartado' };
const CLOSED = ['resuelto', 'descartado'], TRIAGE = ['nuevo', 'verificando'];
const VER = { sin: 'Sin verificar', ok: 'Confirmado', falso: 'Falso / rumor' };
const SOURCES = ['Llamada externa', 'Medios', 'Redes sociales', 'Equipo en campo', 'Responsable de área', 'Mensaje interno', 'Autoridades', 'Comunidad (web)', 'Otro'];
const LEVELS = { 0: 'Normal', 1: 'Atención', 2: 'Alerta', 3: 'Crisis' };
const PHASES = { act: 'Activación', resp: 'Respuesta', cierre: 'Cierre' };
const TEAMS = { sala: 'Sala de crisis', campo: 'Campo' }, TEAMS_S = { sala: 'Sala', campo: 'Campo' };
const MST = { disponible: 'Disponible', camino: 'En camino', sitio: 'En posición', ocupado: 'Ocupado', apoyo: 'Necesita apoyo', fuera: 'Fuera de servicio' };
const ACK = { recibido: 'Recibido', camino: 'En camino', sitio: 'En posición', nodisp: 'No disponible' };
const ALT = { activacion: 'Activación', urgente: 'Urgente', info: 'Informativa' };
const REPORT_TYPES = ['Situación', 'Heridos / salud', 'Seguridad', 'Necesidad logística', 'Prensa en el lugar', 'Otro'];
const APPV = ['entrar', 'puesto', 'tablero', 'alertas', 'mensajes', 'equipos', 'control', 'areas', 'decisiones', 'bitacora', 'gestion'];

let S, dev = { me: '', read: {}, seen: [], ch: 'general' };
const ui = { filter: 'open', pri: '', area: '', q: '', confirm: null, logq: '', sos: false };
const $ = s => document.querySelector(s);
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };

function load() {
  let d = null; try { d = JSON.parse(store.get(KEY)); } catch (e) {}
  S = d && d.v === 2 ? d : window.PEC_SEED();
  try { dev = Object.assign(dev, JSON.parse(store.get(DEVKEY)) || {}); } catch (e) {}
  /* La identidad se guarda también por pestaña: así una misma computadora puede simular sala y campo en dos pestañas. */
  try { const t = sessionStorage.getItem('pec.me'); if (t) dev.me = t; } catch (e) {}
}
function save() { S.updatedAt = Date.now(); store.set(KEY, JSON.stringify(S)); }
function saveDev() { store.set(DEVKEY, JSON.stringify(dev)); try { sessionStorage.setItem('pec.me', dev.me || ''); } catch (e) {} }
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const area = id => S.areas.find(a => a.id === id);
const aname = id => (area(id) || {}).name || id;
const member = id => S.members.find(m => m.id === id);
const me = () => member(dev.me);
const who = m => m ? `${m.name} · ${aname(m.area)}` : 'Sin identificar';
const whoami = () => who(me());
const log = (text, by) => S.log.push({ ts: Date.now(), who: by || whoami(), text });
const hhmm = ts => new Date(ts).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
const isOpen = it => !CLOSED.includes(it.status);
function ago(ts) { const m = Math.round((Date.now() - ts) / 60000); if (m < 1) return 'recién'; if (m < 60) return `hace ${m} min`; return `hace ${Math.floor(m / 60)} h ${m % 60} min`; }
function clock(ms) { const s = Math.max(0, Math.floor(ms / 1000)), p = n => String(n).padStart(2, '0'); return `${p(Math.floor(s / 3600))}:${p(Math.floor(s % 3600 / 60))}:${p(s % 60)}`; }
function sla(it) {
  if (!TRIAGE.includes(it.status) || !PRI[it.pri].sla) return null;
  const left = it.ts + PRI[it.pri].sla * 60000 - Date.now(), m = Math.max(1, Math.round(Math.abs(left) / 60000));
  return left < 0 ? { late: true, t: `Fuera de plazo ${m} min` } : { late: false, t: `Asignar en ${m} min` };
}
function phasesNow() { return S.crisis.phase === 'act' ? ['act'] : S.crisis.phase === 'resp' ? ['act', 'resp'] : ['act', 'resp', 'cierre']; }
function pct(a) { const l = a.checklist.filter(c => phasesNow().includes(c.phase)); return l.length ? Math.round(100 * l.filter(c => c.done).length / l.length) : 0; }
function sortItems(list) {
  return list.slice().sort((a, b) => (isOpen(b) - isOpen(a)) || (isOpen(a) ? (a.pri - b.pri) || (TRIAGE.includes(b.status) - TRIAGE.includes(a.status)) || (a.ts - b.ts) : b.updatedAt - a.updatedAt));
}
const areaChecks = (name, sel) => S.areas.map(a => `<label><input type="checkbox" name="${name}" value="${a.id}" ${sel.includes(a.id) ? 'checked' : ''}> ${esc(a.name)}</label>`).join('');
const opts = (obj, cur) => Object.entries(obj).map(([k, v]) => `<option value="${k}" ${String(k) === String(cur) ? 'selected' : ''}>${esc(v)}</option>`).join('');
const mapLink = loc => /^-?\d+\.\d+,\s*-?\d+\.\d+$/.test(loc || '') ? ` <a href="https://maps.google.com/?q=${encodeURIComponent(loc)}">ver mapa</a>` : '';
const stChip = m => `<span class="chip ms-${m.st}">${m.team === 'sala' && m.st === 'sitio' ? 'En la sala' : MST[m.st]}</span>`;
const teamChip = t => `<span class="tm tm-${t}">${TEAMS_S[t]}</span>`;

/* ---------------- CANALES Y ALERTAS: helpers ---------------- */
function channels() { return [{ id: 'general', name: 'General PEC' }, { id: 'sala', name: 'Sala de crisis' }, { id: 'campo', name: 'Equipos en campo' }].concat(S.areas.map(a => ({ id: 'a-' + a.id, name: a.name }))); }
const chName = id => (channels().find(c => c.id === id) || {}).name || id;
const unread = ch => S.messages.filter(m => m.ch === ch && m.ts > (dev.read[ch] || 0) && m.from !== dev.me).length;
const myChannels = () => { const m = me(); return m ? ['general', m.team, 'a-' + m.area] : ['general']; };
function targetMembers(al) { return S.members.filter(m => al.target === 'todos' || (TEAMS[al.target] ? m.team === al.target : m.area === al.target)); }
const targetName = t => t === 'todos' ? 'Todo el PEC' : TEAMS[t] || aname(t);
const pendingForMe = () => { const m = me(); return m ? S.alerts.filter(a => a.needAck && !a.acks[m.id] && targetMembers(a).some(x => x.id === m.id)).sort((a, b) => b.ts - a.ts) : []; };
function postMsg(ch, text, extra) { const m = Object.assign({ id: uid(), ch, ts: Date.now(), from: dev.me, text, urgent: false, kind: 'msg', item: '' }, extra || {}); S.messages.push(m); return m; }
function sendAlert(type, target, title, text, needAck) {
  const al = { id: uid(), ts: Date.now(), from: dev.me, type, target, needAck, renotify: 0, title, text, acks: {} };
  if (dev.me && targetMembers(al).some(x => x.id === dev.me)) al.acks[dev.me] = { st: 'recibido', ts: al.ts };
  S.alerts.push(al); log(`Alerta ${ALT[type].toLowerCase()} a ${targetName(target)} (${targetMembers(al).length} personas): ${title}`); return al;
}
function newItem(o) {
  const it = Object.assign({ id: uid(), ts: Date.now(), updatedAt: Date.now(), source: 'Otro', pri: 3, status: 'nuevo', ver: 'sin', title: '', detail: '', reporter: '', contact: '', location: '', areas: [], decide: false, notes: [] }, o);
  if (it.areas.length && it.status === 'nuevo') it.status = 'asignado';
  S.items.push(it); return it;
}
function ackBar(al) {
  const tm = targetMembers(al), c = { recibido: 0, camino: 0, sitio: 0, nodisp: 0, falta: 0 };
  tm.forEach(m => { c[(al.acks[m.id] || {}).st || 'falta']++; });
  const n = tm.length || 1, seg = k => c[k] ? `<i class="k-${k}" style="width:${100 * c[k] / n}%" title="${c[k]} ${k === 'falta' ? 'sin responder' : ACK[k]}"></i>` : '';
  return { c, total: tm.length, html: `<span class="ackbar">${['sitio', 'camino', 'recibido', 'nodisp', 'falta'].map(seg).join('')}</span>
    <span class="acklegend">${c.sitio ? `<span><i class="k-sitio"></i>${c.sitio} en posición</span>` : ''}${c.camino ? `<span><i class="k-camino"></i>${c.camino} en camino</span>` : ''}${c.recibido ? `<span><i class="k-recibido"></i>${c.recibido} recibido</span>` : ''}${c.nodisp ? `<span><i class="k-nodisp"></i>${c.nodisp} no disponible</span>` : ''}${c.falta ? `<span><i class="k-falta"></i><b>${c.falta} sin responder</b></span>` : ''}</span>` };
}

/* ---------------- ALARMA (pantalla completa + sonido) ---------------- */
let actx = null;
document.addEventListener('pointerdown', () => { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); } catch (e) {} }, { once: true });
function siren() {
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); const t = actx.currentTime;
    for (let i = 0; i < 6; i++) { const o = actx.createOscillator(), g = actx.createGain(); o.type = 'square'; o.frequency.value = i % 2 ? 660 : 880;
      g.gain.setValueAtTime(.15, t + i * .3); g.gain.setValueAtTime(0, t + i * .3 + .26); o.connect(g).connect(actx.destination); o.start(t + i * .3); o.stop(t + i * .3 + .28); } } catch (e) {}
  try { navigator.vibrate && navigator.vibrate([500, 200, 500, 200, 500]); } catch (e) {}
}
function renderAlarm() {
  const el = $('#alarm'), al = $('#app').hidden ? null : pendingForMe()[0];
  if (!al) { el.hidden = true; return; }
  const key = al.id + ':' + al.renotify;
  if (!dev.seen.includes(key)) { dev.seen.push(key); dev.seen = dev.seen.slice(-50); saveDev(); siren(); }
  const from = member(al.from), more = pendingForMe().length - 1;
  el.className = 'alarm t-' + al.type;
  el.innerHTML = `<div class="alarm-in">
    <p class="alarm-k">Alerta PEC · ${ALT[al.type]} · ${hhmm(al.ts)}</p>
    <h1 id="alarmTitle">${esc(al.title)}</h1>
    ${al.text ? `<p class="alarm-t">${esc(al.text)}</p>` : ''}
    <p class="alarm-f">Envía ${esc(who(from))} · Para: ${esc(targetName(al.target))}</p>
    <div class="alarm-b">${Object.entries(ACK).map(([k, v]) => `<button data-act="ack" data-id="${al.id}" data-st="${k}" class="${k === 'nodisp' ? 'nd' : ''}">${v}</button>`).join('')}</div>
    <p class="alarm-f">Tu respuesta llega a la sala de crisis.${more > 0 ? ` Tenés ${more} alerta${more > 1 ? 's' : ''} más.` : ''}</p></div>`;
  el.hidden = false;
}

/* ---------------- ROUTER ---------------- */
function route() {
  let h = location.hash.slice(1) || 'inicio';
  const isApp = APPV.includes(h) || h.startsWith('area-');
  $('#site').hidden = isApp; $('#app').hidden = !isApp;
  if (!isApp) { $('#alarm').hidden = true; renderSite(); const t = h !== 'inicio' && document.getElementById(h); t ? t.scrollIntoView() : window.scrollTo(0, 0); return; }
  if (h === 'entrar') { if (me()) { location.replace('#' + (me().team === 'campo' ? 'puesto' : 'tablero')); return; } h = 'puesto'; }
  render(); window.scrollTo(0, 0);
  if (!me()) identity();
  if (h === 'mensajes') scrollChat();
}
const current = () => { const h = location.hash.slice(1); return h === 'entrar' ? 'puesto' : h; };
function render() {
  if ($('#app').hidden) return;
  renderBar();
  const v = current(), tab = v.startsWith('area-') ? 'areas' : v;
  const counts = { control: S.items.filter(i => TRIAGE.includes(i.status)).length, decisiones: S.items.filter(i => i.decide && isOpen(i)).length,
    alertas: pendingForMe().length, mensajes: myChannels().reduce((n, c) => n + unread(c), 0), equipos: S.members.filter(m => m.st === 'apoyo').length };
  document.querySelectorAll('#tabs a').forEach(a => {
    a.classList.toggle('on', a.dataset.tab === tab);
    const n = counts[a.dataset.tab] || 0;
    a.innerHTML = esc(a.textContent.replace(/\d+$/, '').trim()) + (n ? `<span class="cnt">${n}</span>` : '');
  });
  const V = { puesto: vPuesto, tablero: vTablero, alertas: vAlertas, mensajes: vMensajes, equipos: vEquipos, control: vControl, areas: vAreas, decisiones: vDecisiones, bitacora: vBitacora, gestion: vGestion };
  $('#view').innerHTML = v.startsWith('area-') ? vArea(v.slice(5)) : (V[v] || vTablero)();
  if (v === 'control') renderQueue();
  if (v === 'mensajes') { dev.read[dev.ch] = Date.now(); saveDev(); }
  renderAlarm();
}
function renderBar() {
  const c = S.crisis, lv = c.active ? c.level : 0, el = $('#statusbar'), m = me();
  el.className = 'statusbar l' + lv;
  el.innerHTML = `<a class="brand" href="#inicio" aria-label="Sitio público"><span class="mark">PEC</span></a>
    <div class="title">${c.active ? esc(c.title) : 'Sin crisis activa'}<small>${c.active ? `Fase de ${PHASES[c.phase].toLowerCase()}, desde las ${hhmm(c.start)}` : 'PEC en guardia'}</small></div>
    <span class="lvl">${LEVELS[lv]}</span>
    ${c.active ? `<span class="clock" data-clock>${clock(Date.now() - c.start)}</span>` : ''}
    <button class="who" data-act="who">${m ? `${esc(m.name)}<span class="wa"> · ${TEAMS_S[m.team]}</span>` : 'Identificarme'}</button>`;
}

/* ---------------- MI PUESTO ---------------- */
function vPuesto() {
  const m = me(); if (!m) return '<p class="empty">Identificate para ver tu puesto.</p>';
  const tasks = S.tasks.filter(t => t.area === m.area && !t.done), ch = 'a-' + m.area;
  const msgs = S.messages.filter(x => myChannels().includes(x.ch)).slice(-5).reverse();
  const myAlerts = S.alerts.filter(a => targetMembers(a).some(x => x.id === m.id)).slice(-3).reverse();
  return `<div class="viewhead"><div><h1>${esc(m.name)}</h1><p class="mute" style="margin:4px 0 0">${esc(area(m.area).full)} · ${teamChip(m.team)}</p></div>
    ${m.team === 'campo' ? `<button class="btn sos" data-act="sos">Necesito apoyo</button>` : ''}</div>
  ${ui.sos ? `<div class="confirm" style="margin-bottom:16px"><p><strong>¿Pedir apoyo a la sala de crisis?</strong> Se crea una entrada P1 en el Control Room y suena una alerta en la sala${m.loc ? ` con tu ubicación: ${esc(m.loc)}` : ''}.</p>
    <button class="btn red" data-act="do-sos">Sí, pedir apoyo ahora</button> <button class="btn line" data-act="no-sos">Cancelar</button></div>` : ''}
  <div class="cols">
    <section class="panel">
      <h2 style="font-size:20px">Mi estado <small class="mute small" style="font-weight:400">actualizado ${ago(m.stAt)}</small></h2>
      <div class="stgrid">${Object.entries(MST).map(([k, v]) => `<button class="stb ms-${k} ${m.st === k ? 'on' : ''}" data-act="mystatus" data-v="${k}">${m.team === 'sala' && k === 'sitio' ? 'En la sala' : v}</button>`).join('')}</div>
      <form class="addrow" data-form="myloc" style="margin-top:14px;flex-wrap:wrap"><input id="my-loc" value="${esc(m.loc)}" placeholder="Dónde estoy" aria-label="Dónde estoy" style="flex:1 1 180px"><button class="btn line small" type="button" data-act="geo">Usar GPS</button><button class="btn small" type="submit">Guardar</button></form>
      <p class="small mute" id="geo-msg" style="margin:6px 0 0">${m.loc ? 'Ubicación actual: ' + esc(m.loc) + mapLink(m.loc) : 'La sala ve tu estado y tu ubicación en Equipos.'}</p>
      <h2 style="font-size:20px;margin-top:24px">Reporte al Control Room</h2>
      <form class="form" data-form="report">
        <div class="grid2"><div><label for="rp-type">Tipo</label><select id="rp-type">${REPORT_TYPES.map(t => `<option>${t}</option>`).join('')}</select></div>
        <div><label for="rp-pri">Urgencia</label><select id="rp-pri"><option value="1">Vidas en riesgo (P1)</option><option value="2">Urgente (P2)</option><option value="3" selected>Informativo (P3)</option></select></div></div>
        <label for="rp-text">Qué está pasando</label><textarea id="rp-text" rows="3" required></textarea>
        <button class="btn" type="submit">Enviar reporte</button>
        <p class="small mute" style="margin:0">Entra a la cola del Control Room y se publica en el canal ${esc(chName(m.team === 'campo' ? 'campo' : 'sala'))}.</p>
      </form>
    </section>
    <div>
      <section class="sec"><h2>Alertas <small><a href="#alertas">Todas</a></small></h2>
        ${myAlerts.map(a => { const k = a.acks[m.id]; return `<div class="mini"><span class="t"><span class="chip al-${a.type}">${ALT[a.type]}</span> ${esc(a.title)}</span><span class="m">${hhmm(a.ts)} · ${k ? 'Respondiste: ' + ACK[k.st] : a.needAck ? '<b style="color:var(--red)">Sin responder</b>' : 'Informativa'}</span></div>`; }).join('') || '<p class="empty">Sin alertas para vos.</p>'}</section>
      <section class="sec" style="margin-top:22px"><h2>Tareas de ${esc(area(m.area).name)} <small>${tasks.length} pendientes</small></h2>
        ${tasks.map(t => `<div class="task"><input type="checkbox" data-task="${t.id}" aria-label="Hecha"><span class="tx">${esc(t.text)}</span><span class="small mute nowrap">${hhmm(t.ts)}</span></div>`).join('') || '<p class="empty">Sin tareas pendientes.</p>'}
        <p class="small" style="margin-top:8px"><a href="#area-${m.area}">Checklist del área</a></p></section>
      <section class="sec" style="margin-top:22px"><h2>Últimos mensajes <small><a href="#mensajes" data-act="gochan" data-ch="${ch}">Abrir</a></small></h2>
        ${msgs.map(x => msgHtml(x, true)).join('') || '<p class="empty">Sin mensajes.</p>'}</section>
    </div>
  </div>`;
}

/* ---------------- TABLERO ---------------- */
const pp = it => `<span class="pp p${it.pri}">P${it.pri}</span>`;
const mini = it => `<button class="mini" data-act="item" data-id="${it.id}"><span class="t">${pp(it)}${esc(it.title)}</span><span class="m">${hhmm(it.ts)} · ${ST[it.status]} · ${it.areas.length ? esc(it.areas.map(aname).join(', ')) : 'Sin asignar'}</span></button>`;
function vTablero() {
  const c = S.crisis, open = S.items.filter(isOpen), late = S.items.filter(i => (sla(i) || {}).late);
  const dec = sortItems(open.filter(i => i.decide)), hot = sortItems(open.filter(i => i.pri <= 2)).slice(0, 5);
  const lv = c.active ? c.level : 0, lastAl = S.alerts.filter(a => a.needAck).slice(-1)[0];
  const campo = S.members.filter(m => m.team === 'campo'), apoyo = S.members.filter(m => m.st === 'apoyo');
  const feed = S.messages.filter(m => m.ch === 'campo' || (member(m.from) || {}).team === 'campo').slice(-5).reverse();
  return `<div class="board">
    <section class="readout l${lv}">
      <div><div class="lvlname">${c.active ? 'Nivel ' + lv + ': ' + LEVELS[lv] : 'Sin crisis activa'}</div><div style="opacity:.85">${c.active ? esc(c.title) : 'Activá una crisis desde Gestión cuando haga falta.'}</div></div>
      ${c.active ? `<div><div class="big" data-clock>${clock(Date.now() - c.start)}</div><div style="opacity:.85">transcurrido desde las ${hhmm(c.start)} · fase de ${PHASES[c.phase].toLowerCase()}</div></div>` : ''}
      <div class="figs">
        <div><b>${open.length}</b><span>entradas abiertas</span></div>
        <div><b>${open.filter(i => i.pri === 1).length}</b><span>críticas (P1)</span></div>
        <div><b class="${late.length ? 'pulse' : ''}">${late.length}</b><span>sin asignar fuera de plazo</span></div>
        <div><b>${dec.length}</b><span>esperan decisión</span></div>
        <div><b>${campo.filter(m => m.st === 'sitio' || m.st === 'ocupado').length}/${campo.length}</b><span>en posición en el campo</span></div>
        <div><b class="${apoyo.length ? 'pulse' : ''}">${apoyo.length}</b><span>piden apoyo</span></div>
      </div>
    </section>
    <section class="strips" aria-label="Avance por área">
      ${S.areas.map(a => { const p = pct(a), n = open.filter(i => i.areas.includes(a.id)).length, ms = S.members.filter(m => m.area === a.id);
        return `<a class="strip" href="#area-${a.id}"><span class="nm">${esc(a.name)}<small>${ms.filter(m => m.team === 'sala').length} en sala · ${ms.filter(m => m.team === 'campo').length} en campo</small></span><span class="bar" title="${p}% del checklist"><i style="width:${p}%"></i></span><span class="meta">${p}% · ${n ? `<b>${n}</b>` : 0} abiertas${ms.some(m => m.st === 'apoyo') ? ' · <b>pide apoyo</b>' : ''}</span></a>`; }).join('')}
    </section>
  </div>
  <div class="cols" style="margin-top:22px">
    <section class="sec"><h2>Última alerta <small><a href="#alertas">Alertas</a></small></h2>
      ${lastAl ? (() => { const b = ackBar(lastAl); return `<div class="panel" style="padding:14px"><p style="margin:0 0 4px;font-weight:600"><span class="chip al-${lastAl.type}">${ALT[lastAl.type]}</span> ${esc(lastAl.title)}</p><p class="small mute" style="margin:0 0 10px">${hhmm(lastAl.ts)} · ${esc(targetName(lastAl.target))} · ${b.total - b.c.falta} de ${b.total} respondieron</p>${b.html}</div>`; })() : '<p class="empty">No se enviaron alertas.</p>'}
      <h2 style="margin-top:22px">Equipos en campo <small><a href="#equipos">Equipos</a></small></h2>
      ${campo.slice().sort((a, b) => (b.st === 'apoyo') - (a.st === 'apoyo')).map(m => `<button class="member ${m.st === 'apoyo' ? 'sos' : ''}" data-act="member" data-id="${m.id}"><span class="mn"><strong>${esc(m.name)}</strong><span class="small mute">${esc(aname(m.area))}${m.loc ? ' · ' + esc(m.loc) : ''}</span></span><span class="r">${stChip(m)}</span></button>`).join('') || '<p class="empty">Nadie en el campo.</p>'}</section>
    <section class="sec"><h2>Desde el campo <small><a href="#mensajes" data-act="gochan" data-ch="campo">Canal</a></small></h2>${feed.map(x => msgHtml(x, true)).join('') || '<p class="empty">Sin mensajes del campo.</p>'}</section>
  </div>
  <div class="cols cols3">
    <section class="sec"><h2>Para decidir <small>Presidencia</small></h2>${dec.map(mini).join('') || '<p class="empty">Nada pendiente de decisión.</p>'}</section>
    <section class="sec"><h2>Críticas y altas <small><a href="#control">Control Room</a></small></h2>${hot.map(mini).join('') || '<p class="empty">Sin entradas P1 o P2 abiertas.</p>'}</section>
    <section class="sec"><h2>Últimas decisiones <small><a href="#decisiones">Todas</a></small></h2>${S.decisions.slice(-3).reverse().map(decHtml).join('') || '<p class="empty">Todavía no hay decisiones registradas.</p>'}</section>
  </div>`;
}

/* ---------------- ALERTAS ---------------- */
function vAlertas() {
  const tgt = Object.assign({ todos: 'Todo el PEC' }, TEAMS, Object.fromEntries(S.areas.map(a => [a.id, 'Área: ' + a.full])));
  return `<div class="viewhead"><h1>Alertas</h1><p class="small mute" style="margin:0">Cada alerta pide confirmación: recibido, en camino, en posición o no disponible.</p></div>
  <div class="cols">
    <form class="panel form" data-form="alert" style="align-self:start">
      <h2 style="font-size:20px;margin:0">Enviar alerta</h2>
      <fieldset class="seg"><legend>Tipo</legend>${Object.entries(ALT).map(([k, v]) => `<label><input type="radio" name="al-type" value="${k}" ${k === 'urgente' ? 'checked' : ''}> ${v}</label>`).join('')}</fieldset>
      <label for="al-target">Para</label><select id="al-target">${opts(tgt, 'todos')}</select>
      <label for="al-title">Título</label><input id="al-title" required maxlength="120" placeholder="Ej.: Equipos de Médicos al punto de reunión">
      <label for="al-text">Mensaje</label><textarea id="al-text" rows="3" placeholder="Qué pasa, dónde, qué tiene que hacer cada uno"></textarea>
      <label class="ck" style="border:0"><input type="checkbox" id="al-ack" checked><span>Pedir confirmación (pantalla de alerta con sonido)</span></label>
      <button class="btn red" type="submit">Enviar alerta</button>
      <p class="small mute" style="margin:0">Llega al instante a quien tenga la app abierta. El aviso por SMS o WhatsApp a quien no la tenga abierta se activa al conectar la base compartida (ver README).</p>
    </form>
    <section class="sec"><h2>Enviadas <small>${S.alerts.length}</small></h2>
      ${S.alerts.slice().reverse().map(al => { const b = ackBar(al), falta = targetMembers(al).filter(m => !al.acks[m.id]);
        return `<div class="alcard"><p style="margin:0;font-weight:600;font-size:17px"><span class="chip al-${al.type}">${ALT[al.type]}</span> ${esc(al.title)}</p>
        ${al.text ? `<p style="margin:4px 0 0">${esc(al.text)}</p>` : ''}
        <p class="small mute" style="margin:4px 0 10px">${hhmm(al.ts)} · ${esc(who(member(al.from)))} → ${esc(targetName(al.target))}${al.needAck ? ` · ${b.total - b.c.falta} de ${b.total} respondieron` : ' · sin pedido de confirmación'}</p>
        ${al.needAck ? b.html : ''}
        ${al.needAck && falta.length ? `<p class="small" style="margin:10px 0 0"><b>Sin responder:</b> ${esc(falta.map(m => m.name).join(', '))}</p><button class="btn line small" style="margin-top:8px" data-act="renotify" data-id="${al.id}">Volver a alertar a ${falta.length === 1 ? 'esa persona' : `esas ${falta.length} personas`}</button>` : ''}
        ${al.needAck ? `<details style="margin-top:10px"><summary class="small">Respuesta por persona</summary><div class="small" style="margin-top:6px">${targetMembers(al).map(m => { const k = al.acks[m.id]; return `<div class="ackrow"><span>${esc(m.name)} <span class="mute">${esc(aname(m.area))}</span></span><span class="${k ? '' : 'late'}">${k ? ACK[k.st] + ' · ' + hhmm(k.ts) : 'Sin responder'}</span></div>`; }).join('')}</div></details>` : ''}
        </div>`; }).join('') || '<p class="empty">Todavía no se enviaron alertas.</p>'}
    </section>
  </div>`;
}

/* ---------------- MENSAJES ---------------- */
function msgHtml(x, compact) {
  const m = member(x.from), it = x.item && S.items.find(i => i.id === x.item);
  return `<div class="msg ${x.urgent ? 'urg' : ''} ${x.from && x.from === dev.me ? 'mine' : ''}">
    <div class="mh"><strong>${esc(m ? m.name : x.fromName || 'Sistema')}</strong>${m ? ' ' + teamChip(m.team) : ''} <span class="mute">${m ? esc(aname(m.area)) + ' · ' : ''}${hhmm(x.ts)}${compact ? ' · ' + esc(chName(x.ch)) : ''}</span>${x.kind === 'report' ? ' <span class="chip">Reporte</span>' : x.kind === 'sos' ? ' <span class="chip falso">Pide apoyo</span>' : ''}${x.urgent ? ' <span class="chip falso">Urgente</span>' : ''}</div>
    <div class="mt">${esc(x.text)}${x.loc ? `<br><span class="small mute">Ubicación: ${esc(x.loc)}</span>${mapLink(x.loc)}` : ''}</div>
    ${compact ? '' : `<div class="ma">${it ? `<button class="lnk" data-act="item" data-id="${it.id}">En Control Room: P${it.pri} · ${ST[it.status]}</button>` : `<button class="lnk" data-act="msg2item" data-id="${x.id}">Pasar al Control Room</button>`}</div>`}
  </div>`;
}
function vMensajes() {
  const chs = channels(), cur = chs.some(c => c.id === dev.ch) ? dev.ch : 'general', mine = myChannels();
  const list = S.messages.filter(x => x.ch === cur);
  return `<div class="viewhead"><h1>Mensajes</h1><p class="small mute" style="margin:0">Todo lo que llega del campo se puede pasar al Control Room con un toque.</p></div>
  <div class="chans">${chs.map(c => { const n = c.id === cur ? 0 : unread(c.id); return `<button class="chipbtn ${c.id === cur ? 'on' : ''} ${mine.includes(c.id) ? 'mine' : ''}" data-act="gochan" data-ch="${c.id}">${esc(c.name)}${n ? `<span class="cnt">${n}</span>` : ''}</button>`; }).join('')}</div>
  <div class="chat" id="chat">${list.map(x => msgHtml(x, false)).join('') || '<p class="empty">Todavía no hay mensajes en este canal.</p>'}</div>
  <form class="composer" data-form="msg"><input id="msg-text" placeholder="Mensaje a ${esc(chName(cur))}" required autocomplete="off" aria-label="Mensaje">
    <label class="urgck"><input type="checkbox" id="msg-urg"> Urgente</label><button class="btn" type="submit">Enviar</button></form>`;
}
function scrollChat() { const c = $('#chat'); if (c) c.scrollTop = c.scrollHeight; }

/* ---------------- EQUIPOS ---------------- */
function vEquipos() {
  const lastAl = S.alerts.filter(a => a.needAck).slice(-1)[0];
  const col = t => { const ms = S.members.filter(m => m.team === t).sort((a, b) => (b.st === 'apoyo') - (a.st === 'apoyo') || a.area.localeCompare(b.area));
    return `<section class="sec"><h2>${TEAMS[t]} <small>${ms.length} personas</small></h2>${ms.map(m => { const k = lastAl && targetMembers(lastAl).some(x => x.id === m.id) ? lastAl.acks[m.id] : null;
      return `<button class="member ${m.st === 'apoyo' ? 'sos' : ''}" data-act="member" data-id="${m.id}"><span class="mn"><strong>${esc(m.name)}</strong><span class="mute small">${esc(aname(m.area))} · <span class="nowrap">${esc(m.phone)}</span></span>${m.loc ? `<span class="small">${esc(m.loc)}</span>` : ''}</span>
        <span class="r">${stChip(m)}<span class="small mute nowrap">${ago(m.stAt)}</span>${lastAl && !k && targetMembers(lastAl).some(x => x.id === m.id) ? '<span class="sla late">No respondió la alerta</span>' : ''}</span></button>`; }).join('') || '<p class="empty">Nadie en este equipo.</p>'}</section>`; };
  const cnt = k => S.members.filter(m => m.st === k).length;
  return `<div class="viewhead"><h1>Equipos</h1><p class="small mute" style="margin:0">Tocá a una persona para cambiar su equipo o estado si lo informa por teléfono.</p></div>
  <div class="tally">${[['sitio', 'En posición'], ['ocupado', 'Ocupados'], ['camino', 'En camino'], ['disponible', 'Disponibles'], ['apoyo', 'Piden apoyo'], ['fuera', 'Fuera de servicio']].map(([k, l]) => `<div class="ms-${k}"><b>${cnt(k)}</b><span>${l}</span></div>`).join('')}</div>
  <div class="cols">${col('sala')}${col('campo')}</div>
  <details class="panel" style="margin-top:22px"><summary style="font-weight:600;cursor:pointer">Agregar persona al PEC</summary>
    <form class="form" data-form="addmember"><div class="grid2"><div><label for="am-name">Nombre</label><input id="am-name" required></div><div><label for="am-phone">Teléfono</label><input id="am-phone" type="tel"></div></div>
    <div class="grid2"><div><label for="am-area">Área</label><select id="am-area">${S.areas.map(a => `<option value="${a.id}">${esc(a.full)}</option>`).join('')}</select></div><div><label for="am-team">Equipo</label><select id="am-team">${opts(TEAMS, 'campo')}</select></div></div>
    <button class="btn" type="submit">Agregar</button></form></details>`;
}
function openMember(id) {
  const m = member(id); if (!m) return; const d = $('#dlg'); d.dataset.kind = 'member'; d.dataset.id = id;
  $('#dlgBody').innerHTML = `<div class="dh"><h2>${esc(m.name)}</h2><button class="x" data-act="close" aria-label="Cerrar">×</button></div>
  <form class="db form" data-form="member"><p class="mute" style="margin:0">${esc(area(m.area).full)} · <span class="nowrap">${esc(m.phone)}</span></p>
    <div class="grid2"><div><label for="mb-team">Equipo</label><select id="mb-team">${opts(TEAMS, m.team)}</select></div><div><label for="mb-st">Estado</label><select id="mb-st">${opts(MST, m.st)}</select></div></div>
    <label for="mb-loc">Ubicación</label><input id="mb-loc" value="${esc(m.loc)}">
    <button class="btn" type="submit">Guardar</button></form>`;
  if (!d.open) d.showModal();
}

/* ---------------- CONTROL ROOM ---------------- */
function vControl() {
  const wide = window.matchMedia('(min-width:1001px)').matches;
  return `<div class="viewhead"><div><h1>Control Room</h1><p class="small mute" style="margin:4px 0 0">Plazo para asignar área: P1 ${PRI[1].sla} min · P2 ${PRI[2].sla} min · P3 ${PRI[3].sla} min · P4 sin plazo</p></div>
    <button class="btn" data-act="sitrep">Parte de situación</button></div>
  <div class="cr">
    <details class="panel intake" ${wide ? 'open' : ''}><summary>Nueva entrada</summary>
      <form id="intake" class="form">
        <label for="in-title">Qué pasa, en una línea</label><input id="in-title" required maxlength="140">
        <label for="in-detail">Detalle</label><textarea id="in-detail" rows="3"></textarea>
        <label for="in-src">Fuente</label><select id="in-src">${SOURCES.map(s => `<option>${esc(s)}</option>`).join('')}</select>
        <div class="grid2"><div><label for="in-rep">Quién reporta</label><input id="in-rep"></div><div><label for="in-contact">Contacto</label><input id="in-contact" type="tel"></div></div>
        <label for="in-loc">Lugar</label><input id="in-loc">
        <fieldset class="seg"><legend>Prioridad</legend>${[1, 2, 3, 4].map(p => `<label><input type="radio" name="in-pri" value="${p}" ${p === 3 ? 'checked' : ''}> P${p} ${PRI[p].l}</label>`).join('')}</fieldset>
        <fieldset class="seg"><legend>Verificación</legend>${Object.entries(VER).map(([k, v]) => `<label><input type="radio" name="in-ver" value="${k}" ${k === 'sin' ? 'checked' : ''}> ${v}</label>`).join('')}</fieldset>
        <label>Áreas responsables</label><div class="checkset">${areaChecks('in-areas', [])}</div>
        <label class="ck" style="border:0"><input type="checkbox" id="in-dec"><span>Requiere decisión de Presidencia</span></label>
        <button class="btn red" type="submit">Registrar entrada</button>
      </form>
    </details>
    <section>
      <div class="filters" id="filters">
        ${[['triage', 'Por atender'], ['open', 'Abiertas'], ['all', 'Todas'], ['closed', 'Cerradas']].map(([k, l]) => `<button class="chipbtn ${ui.filter === k ? 'on' : ''}" data-act="filter" data-v="${k}">${l}</button>`).join('')}
        <select id="f-pri" aria-label="Prioridad"><option value="">Toda prioridad</option>${[1, 2, 3, 4].map(p => `<option value="${p}" ${String(ui.pri) === String(p) ? 'selected' : ''}>P${p} ${PRI[p].l}</option>`).join('')}</select>
        <select id="f-area" aria-label="Área"><option value="">Todas las áreas</option><option value="none" ${ui.area === 'none' ? 'selected' : ''}>Sin asignar</option>${S.areas.map(a => `<option value="${a.id}" ${ui.area === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select>
        <input id="f-q" type="search" placeholder="Buscar…" value="${esc(ui.q)}" aria-label="Buscar">
      </div>
      <div class="queue" id="queue"></div>
    </section>
  </div>`;
}
function row(it) {
  const s = sla(it);
  return `<button class="row ${isOpen(it) ? '' : 'closed'}" data-act="item" data-id="${it.id}">
    <span class="pri p${it.pri}">P${it.pri}</span>
    <span><span class="t">${esc(it.title)}</span><span class="m">${hhmm(it.ts)} · ${esc(it.source)} · ${it.areas.length ? esc(it.areas.map(aname).join(', ')) : '<b style="color:var(--red)">Sin asignar</b>'}${it.notes.length ? ` · ${it.notes.length} novedad${it.notes.length > 1 ? 'es' : ''}` : ''}</span></span>
    <span class="r"><span class="chip">${ST[it.status]}</span><span class="chip ${it.ver}">${VER[it.ver]}</span>${it.decide && isOpen(it) ? '<span class="chip dec">Para decidir</span>' : ''}${s ? `<span class="sla ${s.late ? 'late' : ''}">${s.t}</span>` : ''}</span>
  </button>`;
}
function renderQueue() {
  const q = ui.q.trim().toLowerCase();
  const list = sortItems(S.items.filter(it =>
    (ui.filter === 'all' || (ui.filter === 'open' && isOpen(it)) || (ui.filter === 'closed' && !isOpen(it)) || (ui.filter === 'triage' && TRIAGE.includes(it.status))) &&
    (!ui.pri || it.pri === +ui.pri) &&
    (!ui.area || (ui.area === 'none' ? !it.areas.length : it.areas.includes(ui.area))) &&
    (!q || [it.title, it.detail, it.reporter, it.source, it.location].join(' ').toLowerCase().includes(q))));
  const el = $('#queue'); if (el) el.innerHTML = list.map(row).join('') || '<p class="empty">No hay entradas con estos filtros.</p>';
}

/* ---------------- ITEM DIALOG ---------------- */
function openItem(id) {
  const it = S.items.find(i => i.id === id); if (!it) return;
  const d = $('#dlg'); d.dataset.kind = 'item'; d.dataset.id = id;
  $('#dlgBody').innerHTML = `<div class="dh"><span class="pri p${it.pri}" style="width:52px;flex:none">P${it.pri}</span><h2>${esc(it.title)}</h2><button class="x" data-act="close" aria-label="Cerrar">×</button></div>
  <div class="db">
    ${it.detail ? `<p style="margin:0">${esc(it.detail)}</p>` : ''}
    <p class="small mute" style="margin:0">Entró a las ${hhmm(it.ts)} (${ago(it.ts)}) por ${esc(it.source)}${it.reporter ? ` · Reportó: ${esc(it.reporter)}` : ''}${it.contact ? ` · Tel: <span class="nowrap">${esc(it.contact)}</span>` : ''}${it.location ? ` · Lugar: ${esc(it.location)}${mapLink(it.location)}` : ''}</p>
    <div class="grid2"><div><label for="d-pri">Prioridad</label><select id="d-pri" data-f="pri">${opts(Object.fromEntries([1, 2, 3, 4].map(p => [p, `P${p} ${PRI[p].l}`])), it.pri)}</select></div>
      <div><label for="d-st">Estado</label><select id="d-st" data-f="status">${opts(ST, it.status)}</select></div></div>
    <fieldset class="seg"><legend>Verificación</legend>${Object.entries(VER).map(([k, v]) => `<label><input type="radio" name="d-ver" data-f="ver" value="${k}" ${it.ver === k ? 'checked' : ''}> ${v}</label>`).join('')}</fieldset>
    <div><label>Áreas responsables</label><div class="checkset" style="margin-top:6px">${areaChecks('d-areas', it.areas).replace(/type="checkbox"/g, 'type="checkbox" data-f="areas"')}</div></div>
    <label class="ck" style="border:0;padding:0"><input type="checkbox" data-f="decide" ${it.decide ? 'checked' : ''}><span>Requiere decisión de Presidencia</span></label>
    <div class="notes"><h3>Novedades</h3>${it.notes.map(n => `<div class="n">${esc(n.text)}<small>${hhmm(n.ts)} · ${esc(n.by)}</small></div>`).join('') || '<p class="mute small">Sin novedades todavía.</p>'}
      <form class="addrow" data-form="note"><input id="d-note" placeholder="Agregar novedad o resultado de verificación" required aria-label="Novedad"><button class="btn small" type="submit">Agregar</button></form></div>
    <form data-form="task"><h3>Crear tarea para un área</h3><div class="addrow" style="flex-wrap:wrap"><select id="d-ta" style="width:auto" aria-label="Área">${S.areas.map(a => `<option value="${a.id}" ${it.areas[0] === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select><input id="d-tt" placeholder="Qué tiene que hacer" required aria-label="Tarea" style="flex:1 1 200px"><button class="btn small" type="submit">Crear</button></div>
      <p class="small mute" style="margin:6px 0 0">La tarea también se publica en el canal del área.</p></form>
    <p class="small mute" style="margin:0">Última actualización ${ago(it.updatedAt)}.</p>
  </div>`;
  if (!d.open) d.showModal();
}
function updateItem(it, f, el) {
  const t = `«${it.title}»`;
  if (f === 'pri') { it.pri = +el.value; log(`Prioridad → P${it.pri}: ${t}`); }
  if (f === 'status') { it.status = el.value; log(`Estado → ${ST[it.status]}: ${t}`); if (CLOSED.includes(it.status)) it.decide = false; }
  if (f === 'ver') { it.ver = el.value; log(`Verificación → ${VER[it.ver]}: ${t}`); }
  if (f === 'decide') { it.decide = el.checked; log(`${it.decide ? 'Enviada a' : 'Retirada de'} decisión de Presidencia: ${t}`); }
  if (f === 'areas') {
    it.areas = [...document.querySelectorAll('#dlg input[name="d-areas"]:checked')].map(x => x.value);
    if (it.areas.length && it.status === 'nuevo') it.status = 'asignado';
    log(`Asignada a ${it.areas.map(aname).join(', ') || 'nadie'}: ${t}`);
  }
  it.updatedAt = Date.now(); save(); render(); openItem(it.id);
}

/* ---------------- ÁREAS ---------------- */
function vAreas() {
  const open = S.items.filter(isOpen);
  return `<div class="viewhead"><h1>Áreas</h1><p class="small mute" style="margin:0">Avance del checklist hasta la fase actual: ${PHASES[S.crisis.phase].toLowerCase()}</p></div>
  <div class="area-grid">${S.areas.map(a => { const p = pct(a), ms = S.members.filter(m => m.area === a.id); return `<a class="acard ${a.id === 'control' ? 'ctrl' : ''}" href="#area-${a.id}">
    <h3>${esc(a.full)}</h3><p>${esc(a.lead)} · <span class="nowrap">${esc(a.phone)}</span></p>
    <span class="bar" style="margin:8px 0 2px"><i style="width:${p}%"></i></span>
    <p>${p}% del checklist · ${open.filter(i => i.areas.includes(a.id)).length} entradas · ${ms.filter(m => m.team === 'sala').length} en sala, ${ms.filter(m => m.team === 'campo').length} en campo</p></a>`; }).join('')}</div>`;
}
function vArea(id) {
  const a = area(id); if (!a) return '<p class="empty">Área no encontrada. <a href="#areas">Volver</a></p>';
  const p = pct(a), items = sortItems(S.items.filter(i => i.areas.includes(id) && isOpen(i))), tasks = S.tasks.filter(t => t.area === id), ms = S.members.filter(m => m.area === id);
  return `<p style="margin:0 0 10px"><a href="#areas">← Todas las áreas</a></p>
  <div class="ahead"><div><h1 style="font-size:clamp(28px,4vw,44px)">${esc(a.full)}</h1><p style="max-width:44em">${esc(a.mission)}</p>
    <p class="small mute" style="margin:0">Responsable: <strong style="color:var(--ink)">${esc(a.lead)}</strong> · <span class="nowrap">${esc(a.phone)}</span> · <a href="#mensajes" data-act="gochan" data-ch="a-${a.id}">Canal del área</a></p></div>
    <div class="bigpct">${p}%<small>checklist a la fecha</small></div></div>
  <div class="cols">
    <section class="checks panel">${Object.entries(PHASES).map(([ph, l]) => { const list = a.checklist.filter(c => c.phase === ph);
      return `<h3>${l} · ${list.filter(c => c.done).length}/${list.length}${S.crisis.phase === ph ? ' · fase actual' : ''}</h3>` + list.map(c => `<label class="ck ${c.done ? 'done' : ''}"><input type="checkbox" data-ck="${a.id}:${c.id}" ${c.done ? 'checked' : ''}><span><span class="tx">${esc(c.text)}</span>${c.done ? `<small>${hhmm(c.at)} · ${esc(c.by)}</small>` : ''}</span></label>`).join(''); }).join('')}
    </section>
    <div>
      <section class="sec"><h2>Equipo <small>${ms.length} personas</small></h2>${ms.map(m => `<button class="member" data-act="member" data-id="${m.id}"><span class="mn"><strong>${esc(m.name)}</strong><span class="small mute">${TEAMS[m.team]}${m.loc ? ' · ' + esc(m.loc) : ''}</span></span><span class="r">${stChip(m)}</span></button>`).join('') || '<p class="empty">Sin personas asignadas.</p>'}</section>
      <section class="sec" style="margin-top:24px"><h2>Tareas <small>${tasks.filter(t => !t.done).length} pendientes</small></h2>
        ${tasks.map(t => `<div class="task ${t.done ? 'done' : ''}"><input type="checkbox" data-task="${t.id}" ${t.done ? 'checked' : ''} aria-label="Hecha"><span class="tx">${esc(t.text)}</span><span class="small mute nowrap">${hhmm(t.ts)}</span></div>`).join('') || '<p class="empty">Sin tareas.</p>'}
        <form class="addrow" data-form="newtask" data-area="${a.id}"><input id="nt" placeholder="Nueva tarea para ${esc(a.name)}" required aria-label="Nueva tarea"><button class="btn small" type="submit">Agregar</button></form></section>
      <section class="sec" style="margin-top:24px"><h2>Entradas asignadas <small>${items.length} abiertas</small></h2>${items.map(mini).join('') || '<p class="empty">Ninguna entrada abierta para esta área.</p>'}</section>
      <section class="sec" style="margin-top:24px"><h2>Responsabilidades</h2><ul class="resp">${a.resp.map(r => `<li>${esc(r)}</li>`).join('')}</ul></section>
    </div>
  </div>`;
}

/* ---------------- DECISIONES ---------------- */
function decHtml(d) { return `<div class="dec"><div class="t">${esc(d.text)}</div>${d.why ? `<div class="w">${esc(d.why)}</div>` : ''}<div class="small mute">${hhmm(d.ts)} · ${esc(d.by)}${d.areas.length ? ' · Afecta a ' + esc(d.areas.map(aname).join(', ')) : ''}</div></div>`; }
function vDecisiones() {
  const pend = sortItems(S.items.filter(i => i.decide && isOpen(i)));
  return `<div class="viewhead"><h1>Decisiones</h1><p class="small mute" style="margin:0">Cada decisión queda registrada con su fundamento y hora.</p></div>
  <div class="cols">
    <div>
      <section class="sec"><h2>Esperan decisión <small>${pend.length}</small></h2>${pend.map(mini).join('') || '<p class="empty">Nada pendiente.</p>'}</section>
      <form class="panel form" data-form="decision" style="margin-top:18px">
        <h3 style="margin:0">Registrar decisión</h3>
        <label for="dc-text">Decisión</label><input id="dc-text" required>
        <label for="dc-why">Fundamento</label><textarea id="dc-why" rows="2"></textarea>
        <label for="dc-item">Responde a la entrada</label><select id="dc-item"><option value="">Ninguna</option>${pend.concat(S.items.filter(i => isOpen(i) && !i.decide)).map(i => `<option value="${i.id}">P${i.pri} · ${esc(i.title.slice(0, 70))}</option>`).join('')}</select>
        <label>Áreas que deben ejecutarla</label><div class="checkset">${areaChecks('dc-areas', [])}</div>
        <label class="ck" style="border:0"><input type="checkbox" id="dc-alert"><span>Avisar con alerta a las áreas elegidas</span></label>
        <p class="small mute" style="margin:0">Cada área afectada recibe una tarea y un mensaje en su canal.</p>
        <button class="btn" type="submit">Registrar decisión</button>
      </form>
    </div>
    <section class="sec"><h2>Registro <small>${S.decisions.length}</small></h2>${S.decisions.slice().reverse().map(decHtml).join('') || '<p class="empty">Todavía no hay decisiones.</p>'}</section>
  </div>`;
}

/* ---------------- BITÁCORA ---------------- */
function vBitacora() {
  return `<div class="viewhead"><h1>Bitácora</h1><div class="filters" style="margin:0"><input id="logq" type="search" placeholder="Buscar en la bitácora" value="${esc(ui.logq)}" aria-label="Buscar"><button class="btn line small" data-act="copylog">Copiar como texto</button></div></div>
  <div class="logl" id="logl">${logRows()}</div>`;
}
function logRows() {
  const q = ui.logq.trim().toLowerCase();
  return S.log.slice().reverse().filter(l => !q || (l.text + ' ' + l.who).toLowerCase().includes(q)).map(l => `<time>${hhmm(l.ts)}</time><div>${esc(l.text)}<small>${esc(l.who)}</small></div>`).join('') || '<p class="empty" style="grid-column:1/-1">Sin registros.</p>';
}

/* ---------------- GESTIÓN ---------------- */
function confirmBox(kind, text, yes) {
  return ui.confirm === kind ? `<div class="confirm"><p>${text}</p><button class="btn red small" data-act="do-${kind}">${yes}</button> <button class="btn line small" data-act="cancel">Cancelar</button></div>` : '';
}
function vGestion() {
  const c = S.crisis;
  return `<div class="viewhead"><h1>Gestión</h1></div>
  <div class="cols">
    <section class="panel">
      ${c.active ? `<h2 style="font-size:20px">Crisis activa</h2>
        <div class="form"><label for="g-title">Nombre</label><input id="g-title" data-g="title" value="${esc(c.title)}">
        <div class="grid2"><div><label for="g-level">Nivel</label><select id="g-level" data-g="level">${opts({ 1: '1 · Atención', 2: '2 · Alerta', 3: '3 · Crisis' }, c.level)}</select></div>
        <div><label for="g-phase">Fase</label><select id="g-phase" data-g="phase">${opts(PHASES, c.phase)}</select></div></div></div>
        <p style="margin-top:16px"><button class="btn line" data-act="ask-close">Cerrar la crisis</button></p>
        ${confirmBox('close', 'La crisis pasa a "Normal" y se avisa a todo el PEC. Las entradas, mensajes, decisiones y la bitácora se conservan.', 'Sí, cerrar')}`
      : `<h2 style="font-size:20px">Activar el PEC</h2>
        <form class="form" data-form="activate"><label for="g-new">Nombre de la crisis</label><input id="g-new" required placeholder="Ej.: Amenaza en institución del barrio norte">
        <label for="g-newlvl">Nivel</label><select id="g-newlvl">${opts({ 1: '1 · Atención', 2: '2 · Alerta', 3: '3 · Crisis' }, 3)}</select>
        <label for="g-newtext">Instrucciones para la alerta de activación</label><textarea id="g-newtext" rows="2" placeholder="Dónde funciona la sala, a dónde va cada equipo"></textarea>
        <p class="small mute">Suena la alerta de activación en todo el PEC. Se vacían la cola, mensajes, tareas, decisiones y la bitácora, y los checklists vuelven a cero. Exportá antes si querés conservar la crisis anterior.</p>
        <button class="btn red" type="submit">Activar y alertar a todos</button></form>`}
    </section>
    <section class="panel">
      <h2 style="font-size:20px">Mi identidad en este dispositivo</h2>
      <p>${esc(whoami())}${me() ? ' · ' + TEAMS[me().team] : ''}</p><button class="btn line small" data-act="who">Cambiar</button>
      <h2 style="font-size:20px;margin-top:24px">Datos</h2>
      <p class="small mute">Por ahora los datos viven en este navegador y se sincronizan entre pestañas del mismo equipo. Para que sala y campo se vean desde distintos teléfonos hace falta conectar la base compartida (ver README).</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn line small" data-act="export">Exportar JSON</button>
      <label class="btn line small" for="g-import">Importar JSON</label><input id="g-import" type="file" accept="application/json" hidden>
      <button class="btn line small" data-act="ask-reset">Cargar simulacro de ejemplo</button></div>
      ${confirmBox('reset', 'Se reemplazan todos los datos por el simulacro de ejemplo.', 'Sí, reemplazar')}
    </section>
  </div>
  <section class="sec" style="margin-top:24px"><h2>Responsables de área</h2>
    <div class="scroll"><table class="stack" style="width:100%;border-collapse:collapse"><thead><tr><th style="text-align:left">Área</th><th style="text-align:left">Responsable</th><th style="text-align:left">Teléfono</th></tr></thead><tbody>
    ${S.areas.map(a => `<tr><td data-l="Área" style="padding:6px 8px 6px 0;font-weight:600">${esc(a.full)}</td><td data-l="Responsable" style="padding:6px 8px"><input data-lead="${a.id}" data-k="lead" value="${esc(a.lead)}" aria-label="Responsable de ${esc(a.name)}"></td><td data-l="Teléfono" style="padding:6px 0 6px 8px"><input data-lead="${a.id}" data-k="phone" value="${esc(a.phone)}" type="tel" aria-label="Teléfono de ${esc(a.name)}"></td></tr>`).join('')}
    </tbody></table></div></section>`;
}

/* ---------------- DIÁLOGOS ---------------- */
function identity() {
  const d = $('#dlg'), m = me(); d.dataset.kind = 'who';
  $('#dlgBody').innerHTML = `<div class="dh"><h2>¿Quién está usando este dispositivo?</h2>${m ? '<button class="x" data-act="close" aria-label="Cerrar">×</button>' : ''}</div>
  <form class="db form" data-form="who"><p class="mute" style="margin:0">Así te llegan las alertas de tu equipo y tu área, y tu nombre queda en cada acción.</p>
    <label for="w-mem">Soy</label><select id="w-mem"><option value="">Elegí tu nombre</option>${S.areas.map(a => `<optgroup label="${esc(a.full)}">${S.members.filter(x => x.area === a.id).map(x => `<option value="${x.id}" ${m && m.id === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</optgroup>`).join('')}<option value="new">No estoy en la lista</option></select>
    <div id="w-new" hidden><div class="grid2"><div><label for="w-name">Nombre</label><input id="w-name" autocomplete="name"></div><div><label for="w-phone">Teléfono</label><input id="w-phone" type="tel"></div></div>
      <label for="w-area">Área</label><select id="w-area">${S.areas.map(a => `<option value="${a.id}">${esc(a.full)}</option>`).join('')}</select></div>
    <fieldset class="seg"><legend>Hoy estoy en</legend>${Object.entries(TEAMS).map(([k, v]) => `<label><input type="radio" name="w-team" value="${k}" ${(m ? m.team : 'sala') === k ? 'checked' : ''}> ${v}</label>`).join('')}</fieldset>
    <p class="small" id="w-err" style="color:var(--red);margin:0" hidden>Elegí tu nombre o completá tus datos.</p>
    <button class="btn" type="submit">Entrar</button></form>`;
  if (!d.open) d.showModal();
}
function sitrepText() {
  const c = S.crisis, open = sortItems(S.items.filter(isOpen)), now = Date.now();
  const L = [`PARTE DE SITUACIÓN PEC · ${new Date(now).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })}`,
    c.active ? `${c.title}\nNivel ${c.level} (${LEVELS[c.level]}) · Fase de ${PHASES[c.phase].toLowerCase()} · ${clock(now - c.start)} transcurrido` : 'Sin crisis activa', '',
    `Entradas: ${S.items.length} en total, ${open.length} abiertas, ${open.filter(i => i.pri === 1).length} críticas.`,
    `Equipos: ${S.members.filter(m => m.team === 'sala').length} en sala, ${S.members.filter(m => m.team === 'campo').length} en campo (${S.members.filter(m => m.team === 'campo' && ['sitio', 'ocupado'].includes(m.st)).length} en posición, ${S.members.filter(m => m.st === 'camino').length} en camino, ${S.members.filter(m => m.st === 'apoyo').length} piden apoyo).`, '', 'ABIERTAS POR PRIORIDAD'];
  open.forEach(i => L.push(`[P${i.pri}] ${i.title} · ${ST[i.status]} · ${VER[i.ver]} · ${i.areas.map(aname).join(', ') || 'SIN ASIGNAR'}`));
  const dec = open.filter(i => i.decide); L.push('', 'PARA DECIDIR'); dec.forEach(i => L.push(`- ${i.title}`)); if (!dec.length) L.push('- Nada pendiente');
  L.push('', 'DECISIONES TOMADAS'); S.decisions.forEach(d => L.push(`${hhmm(d.ts)} ${d.text}`)); if (!S.decisions.length) L.push('- Ninguna');
  const f = S.items.filter(i => i.ver === 'falso'); if (f.length) { L.push('', 'RUMORES DESMENTIDOS (no difundir)'); f.forEach(i => L.push(`- ${i.title}`)); }
  L.push('', 'AVANCE POR ÁREA'); S.areas.forEach(a => L.push(`${a.name}: checklist ${pct(a)}% · ${open.filter(i => i.areas.includes(a.id)).length} abiertas · ${S.tasks.filter(t => t.area === a.id && !t.done).length} tareas`));
  return L.join('\n');
}
function sitrep() {
  const d = $('#dlg'); d.dataset.kind = 'sitrep';
  $('#dlgBody').innerHTML = `<div class="dh"><h2>Parte de situación</h2><button class="x" data-act="close" aria-label="Cerrar">×</button></div>
  <div class="db"><p class="small mute" style="margin:0">Para leer en la reunión de situación o publicar en un canal. Solo incluye información ya registrada.</p>
  <pre class="sitrep" id="sitrep">${esc(sitrepText())}</pre><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="btn" data-act="copy-sitrep">Copiar</button><button class="btn line" data-act="post-sitrep">Publicar en Sala de crisis</button><span class="small mute" id="copied"></span></div></div>`;
  if (!d.open) d.showModal();
  log('Se generó un parte de situación'); save();
}
function copy(text, out) {
  const ok = () => { if (out) out.textContent = 'Copiado.'; }, fail = () => { if (out) out.textContent = 'No se pudo copiar: seleccioná el texto y copialo a mano.'; };
  try { navigator.clipboard.writeText(text).then(ok, fail); } catch (e) { fail(); }
}
function setMyStatus(st) { const m = me(); if (!m || m.st === st) return; m.st = st; m.stAt = Date.now(); log(`Estado → ${MST[st]}`); }
function getLoc(cb) {
  try { navigator.geolocation.getCurrentPosition(p => cb(`${p.coords.latitude.toFixed(5)}, ${p.coords.longitude.toFixed(5)}`), () => cb(null), { timeout: 8000, enableHighAccuracy: true }); } catch (e) { cb(null); }
}

/* ---------------- EVENTOS ---------------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const act = b.dataset.act;
  if (act === 'item') openItem(b.dataset.id);
  else if (act === 'member') openMember(b.dataset.id);
  else if (act === 'close') $('#dlg').close();
  else if (act === 'who') identity();
  else if (act === 'sitrep') sitrep();
  else if (act === 'copy-sitrep') copy(sitrepText(), $('#copied'));
  else if (act === 'post-sitrep') { postMsg('sala', sitrepText(), { kind: 'report' }); save(); $('#copied').textContent = 'Publicado en Sala de crisis.'; render(); }
  else if (act === 'copylog') { copy(S.log.map(l => `${hhmm(l.ts)}  ${l.text}  (${l.who})`).join('\n'), null); b.textContent = 'Copiado'; }
  else if (act === 'filter') { ui.filter = b.dataset.v; document.querySelectorAll('#filters .chipbtn').forEach(x => x.classList.toggle('on', x === b)); renderQueue(); }
  else if (act === 'gochan') { e.preventDefault(); dev.ch = b.dataset.ch; saveDev(); if (current() === 'mensajes') { render(); scrollChat(); } else location.hash = 'mensajes'; }
  else if (act === 'ack') {
    const al = S.alerts.find(a => a.id === b.dataset.id), m = me(); if (!al || !m) return;
    al.acks[m.id] = { st: b.dataset.st, ts: Date.now() };
    setMyStatus({ camino: 'camino', sitio: 'sitio', nodisp: 'fuera' }[b.dataset.st] || (m.st === 'fuera' ? 'disponible' : m.st));
    log(`Respondió la alerta «${al.title}»: ${ACK[b.dataset.st]}`); save(); render();
  }
  else if (act === 'renotify') { const al = S.alerts.find(a => a.id === b.dataset.id); if (!al) return; al.renotify = Date.now(); log(`Se volvió a alertar a quienes no respondieron: ${al.title}`); save(); render(); }
  else if (act === 'mystatus') { setMyStatus(b.dataset.v); save(); render(); }
  else if (act === 'sos') { ui.sos = true; render(); }
  else if (act === 'no-sos') { ui.sos = false; render(); }
  else if (act === 'do-sos') {
    const m = me(); ui.sos = false; if (!m) return;
    const it = newItem({ source: 'Equipo en campo', pri: 1, ver: 'ok', title: `Pedido de apoyo: ${m.name} (${aname(m.area)})`, detail: 'Pedido de apoyo desde la app.', reporter: who(m), contact: m.phone, location: m.loc, areas: ['control', 'seguridad'] });
    setMyStatus('apoyo');
    postMsg('campo', `Necesito apoyo${m.loc ? ' en ' + m.loc : ''}.`, { kind: 'sos', urgent: true, item: it.id, loc: m.loc });
    sendAlert('urgente', 'sala', `${m.name} pide apoyo`, `${aname(m.area)} · ${m.loc || 'sin ubicación'} · Tel. ${m.phone}`, true);
    save(); render();
  }
  else if (act === 'geo') {
    const out = $('#geo-msg'); out.textContent = 'Buscando tu ubicación…';
    getLoc(loc => { if (!loc) { out.textContent = 'No se pudo obtener la ubicación. Escribila a mano.'; return; } const m = me(); m.loc = loc; m.stAt = Date.now(); log(`Ubicación actualizada: ${loc}`); save(); render(); });
  }
  else if (act === 'msg2item') {
    const x = S.messages.find(y => y.id === b.dataset.id); if (!x) return; const m = member(x.from);
    const it = newItem({ source: m && m.team === 'campo' ? 'Equipo en campo' : 'Mensaje interno', pri: x.urgent ? 2 : 3, title: x.text.length > 90 ? x.text.slice(0, 87) + '…' : x.text, detail: x.text, reporter: who(m), contact: m ? m.phone : '', location: x.loc || (m ? m.loc : '') });
    x.item = it.id; log(`Mensaje de ${who(m)} pasado al Control Room: ${it.title}`); save(); render(); openItem(it.id);
  }
  else if (act.startsWith('ask-')) { ui.confirm = act.slice(4); render(); }
  else if (act === 'cancel') { ui.confirm = null; render(); }
  else if (act === 'do-close') {
    S.crisis.active = false; S.crisis.level = 0; log('Crisis cerrada. Nivel: Normal.');
    sendAlert('info', 'todos', 'Fin de la crisis', 'El PEC vuelve a guardia. Gracias a todos los equipos.', false); postMsg('general', 'Fin de la crisis. El PEC vuelve a guardia. Gracias a todos.');
    ui.confirm = null; save(); render();
  }
  else if (act === 'do-reset') { S = window.PEC_SEED(); ui.confirm = null; save(); render(); if (!me()) identity(); }
  else if (act === 'export') {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' }));
    a.download = `pec-${new Date().toISOString().slice(0, 16).replace(':', '')}.json`; a.click();
  }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'w-mem') { $('#w-new').hidden = t.value !== 'new'; const m = member(t.value); if (m) { const r = document.querySelector(`input[name="w-team"][value="${m.team}"]`); if (r) r.checked = true; } return; }
  if (t.closest('#dlg') && t.dataset.f) { const it = S.items.find(i => i.id === $('#dlg').dataset.id); if (it) updateItem(it, t.dataset.f, t); return; }
  if (t.dataset.ck) {
    const [aid, cid] = t.dataset.ck.split(':'), a = area(aid), c = a && a.checklist.find(x => x.id === cid); if (!c) return;
    c.done = t.checked; c.by = c.done ? whoami() : ''; c.at = c.done ? Date.now() : 0;
    log(`Checklist ${a.name}: ${c.done ? 'hecho' : 'desmarcado'} «${c.text}»`); save(); render(); return;
  }
  if (t.dataset.task) {
    const k = S.tasks.find(x => x.id === t.dataset.task); if (!k) return;
    k.done = t.checked; log(`Tarea de ${aname(k.area)} ${k.done ? 'completada' : 'reabierta'}: «${k.text}»`); save(); render(); return;
  }
  if (t.dataset.g) {
    const c = S.crisis, v = t.dataset.g === 'level' ? +t.value : t.value; if (!String(v).trim()) return;
    c[t.dataset.g] = v; log(t.dataset.g === 'level' ? `Nivel → ${LEVELS[v]}` : t.dataset.g === 'phase' ? `Fase → ${PHASES[v]}` : `Crisis renombrada: ${v}`); save(); render(); return;
  }
  if (t.dataset.lead) { const a = area(t.dataset.lead); a[t.dataset.k] = t.value; log(`${a.name}: ${t.dataset.k === 'lead' ? 'responsable' : 'teléfono'} → ${t.value}`); save(); return; }
  if (t.id === 'f-pri') { ui.pri = t.value; renderQueue(); }
  if (t.id === 'f-area') { ui.area = t.value; renderQueue(); }
  if (t.id === 'g-import' && t.files[0]) {
    t.files[0].text().then(txt => { const d = JSON.parse(txt); if (d.v !== 2 || !Array.isArray(d.items)) throw 0; S = d; log('Datos importados desde archivo'); save(); render(); })
      .catch(() => { const p = document.createElement('p'); p.className = 'confirm small'; p.textContent = 'Ese archivo no es una exportación válida del PEC.'; t.closest('section').append(p); });
  }
});
document.addEventListener('input', e => {
  if (e.target.id === 'f-q') { ui.q = e.target.value; renderQueue(); }
  if (e.target.id === 'logq') { ui.logq = e.target.value; $('#logl').innerHTML = logRows(); }
});
const val = id => (document.getElementById(id) || {}).value || '';
const checked = name => [...document.querySelectorAll(`input[name="${name}"]:checked`)].map(x => x.value);
document.addEventListener('submit', e => {
  const f = e.target; e.preventDefault();
  if (f.id === 'publicForm') {
    const what = val('pf-what').trim(); if (!what) return;
    const it = newItem({ source: 'Comunidad (web)', pri: +(checked('urg')[0] || 3), title: what.length > 90 ? what.slice(0, 87) + '…' : what, detail: what,
      reporter: 'Formulario web: ' + val('pf-name').trim(), contact: val('pf-phone').trim(), location: val('pf-where').trim() });
    log(`Nueva entrada P${it.pri} desde el sitio: ${it.title}`, 'Sitio público'); save();
    f.reset(); $('#pf-ok').hidden = false; return;
  }
  if (f.id === 'intake') {
    const it = newItem({ source: val('in-src'), pri: +(checked('in-pri')[0] || 3), ver: checked('in-ver')[0] || 'sin', title: val('in-title').trim(), detail: val('in-detail').trim(),
      reporter: val('in-rep').trim(), contact: val('in-contact').trim(), location: val('in-loc').trim(), areas: checked('in-areas'), decide: $('#in-dec').checked });
    log(`Nueva entrada P${it.pri}: ${it.title}${it.areas.length ? ' → ' + it.areas.map(aname).join(', ') : ''}`); save(); render(); return;
  }
  if (f.dataset.form === 'note' || f.dataset.form === 'task') {
    const it = S.items.find(i => i.id === $('#dlg').dataset.id); if (!it) return;
    if (f.dataset.form === 'note') { const tx = val('d-note').trim(); if (!tx) return; it.notes.push({ ts: Date.now(), by: whoami(), text: tx }); log(`Novedad en «${it.title}»: ${tx}`); }
    else { const tx = val('d-tt').trim(), ar = val('d-ta'); if (!tx) return; S.tasks.push({ id: uid(), area: ar, text: tx, done: false, ts: Date.now(), from: it.id });
      postMsg('a-' + ar, `Nueva tarea: ${tx}`, { item: it.id });
      if (!it.areas.includes(ar)) it.areas.push(ar); if (it.status === 'nuevo') it.status = 'asignado'; log(`Tarea para ${aname(ar)}: ${tx}`); }
    it.updatedAt = Date.now(); save(); render(); openItem(it.id); return;
  }
  if (f.dataset.form === 'newtask') { const tx = val('nt').trim(); if (!tx) return; S.tasks.push({ id: uid(), area: f.dataset.area, text: tx, done: false, ts: Date.now(), from: '' }); postMsg('a-' + f.dataset.area, `Nueva tarea: ${tx}`); log(`Tarea para ${aname(f.dataset.area)}: ${tx}`); save(); render(); return; }
  if (f.dataset.form === 'decision') {
    const d = { id: uid(), ts: Date.now(), text: val('dc-text').trim(), why: val('dc-why').trim(), by: whoami(), areas: checked('dc-areas') }; if (!d.text) return;
    S.decisions.push(d);
    d.areas.forEach(a => { S.tasks.push({ id: uid(), area: a, text: 'Ejecutar decisión: ' + d.text, done: false, ts: d.ts, from: '' }); postMsg('a-' + a, `Decisión de Presidencia: ${d.text}`, { urgent: true }); });
    if ($('#dc-alert').checked) d.areas.forEach(a => sendAlert('urgente', a, 'Decisión: ' + d.text, d.why, true));
    const it = S.items.find(i => i.id === val('dc-item')); if (it) { it.decide = false; it.notes.push({ ts: d.ts, by: d.by, text: 'Decisión: ' + d.text }); it.updatedAt = d.ts; }
    log(`Decisión: ${d.text}`); save(); render(); return;
  }
  if (f.dataset.form === 'activate') {
    const title = val('g-new').trim(); if (!title) return; const lvl = +val('g-newlvl') || 3, text = val('g-newtext').trim();
    S.items = []; S.tasks = []; S.decisions = []; S.log = []; S.messages = []; S.alerts = [];
    S.areas.forEach(a => a.checklist.forEach(c => { c.done = false; c.by = ''; c.at = 0; }));
    S.members.forEach(m => { m.st = 'disponible'; m.stAt = Date.now(); m.loc = ''; });
    S.crisis = { active: true, title, level: lvl, phase: 'act', start: Date.now() };
    log(`Crisis activada: ${title}. Nivel: ${LEVELS[lvl]}.`);
    sendAlert('activacion', 'todos', 'Activación PEC: ' + title, text || 'Confirmá si estás disponible y a dónde vas.', true);
    postMsg('general', `Se activa el PEC: ${title}.${text ? ' ' + text : ''}`, { urgent: true });
    save(); location.hash = 'tablero'; render(); return;
  }
  if (f.dataset.form === 'alert') {
    const title = val('al-title').trim(); if (!title) return;
    const al = sendAlert(checked('al-type')[0] || 'urgente', val('al-target'), title, val('al-text').trim(), $('#al-ack').checked);
    postMsg(TEAMS[al.target] ? al.target : al.target === 'todos' ? 'general' : 'a-' + al.target, `Alerta: ${title}${al.text ? '. ' + al.text : ''}`, { urgent: al.type !== 'info' });
    save(); render(); return;
  }
  if (f.dataset.form === 'msg') {
    const tx = val('msg-text').trim(); if (!tx || !me()) return;
    postMsg(dev.ch, tx, { urgent: $('#msg-urg').checked }); dev.read[dev.ch] = Date.now(); saveDev(); save(); render(); scrollChat(); $('#msg-text').focus(); return;
  }
  if (f.dataset.form === 'report') {
    const m = me(), tx = val('rp-text').trim(); if (!m || !tx) return; const type = val('rp-type'), pri = +val('rp-pri');
    const it = newItem({ source: m.team === 'campo' ? 'Equipo en campo' : 'Responsable de área', pri, title: `${type}: ${tx.length > 80 ? tx.slice(0, 77) + '…' : tx}`, detail: tx, reporter: who(m), contact: m.phone, location: m.loc });
    postMsg(m.team === 'campo' ? 'campo' : 'sala', `${type}: ${tx}`, { kind: 'report', urgent: pri <= 2, item: it.id, loc: m.loc });
    log(`Reporte P${pri} al Control Room: ${it.title}`); save(); render(); return;
  }
  if (f.dataset.form === 'myloc') { const m = me(); if (!m) return; m.loc = val('my-loc').trim(); m.stAt = Date.now(); log(`Ubicación: ${m.loc || 'sin datos'}`); save(); render(); return; }
  if (f.dataset.form === 'member') {
    const m = member($('#dlg').dataset.id); if (!m) return;
    const nt = val('mb-team'), ns = val('mb-st'), nl = val('mb-loc').trim();
    if (nt !== m.team || ns !== m.st || nl !== m.loc) { m.team = nt; m.st = ns; m.loc = nl; m.stAt = Date.now(); log(`${m.name}: ${TEAMS[nt]} · ${MST[ns]}${nl ? ' · ' + nl : ''}`); save(); }
    $('#dlg').close(); render(); return;
  }
  if (f.dataset.form === 'addmember') {
    const name = val('am-name').trim(); if (!name) return;
    S.members.push({ id: uid(), name, area: val('am-area'), team: val('am-team'), st: 'disponible', stAt: Date.now(), loc: '', phone: val('am-phone').trim() });
    log(`Nueva persona en el PEC: ${name} (${aname(val('am-area'))})`); save(); render(); return;
  }
  if (f.dataset.form === 'who') {
    let id = val('w-mem'); const team = checked('w-team')[0] || 'sala';
    if (id === 'new') { const name = val('w-name').trim(); if (!name) { $('#w-err').hidden = false; return; }
      id = uid(); S.members.push({ id, name, area: val('w-area'), team, st: 'disponible', stAt: Date.now(), loc: '', phone: val('w-phone').trim() }); log(`Nueva persona en el PEC: ${name}`, name); }
    const m = member(id); if (!m) { $('#w-err').hidden = false; return; }
    if (m.team !== team) { m.team = team; m.stAt = Date.now(); }
    if (dev.me !== id) dev.ch = team; dev.me = id; saveDev(); save(); $('#dlg').close();
    if (location.hash === '#entrar') location.replace('#' + (team === 'campo' ? 'puesto' : 'tablero')); else render();
  }
});
$('#dlg').addEventListener('cancel', e => { if (!me() && $('#dlg').dataset.kind === 'who') e.preventDefault(); });
$('#dlg').addEventListener('click', e => { if (e.target === $('#dlg') && (me() || $('#dlg').dataset.kind !== 'who')) $('#dlg').close(); });

/* Otra pestaña o dispositivo cambió los datos, o pasa el tiempo: refrescar sin pisar lo que se está escribiendo. */
const typing = () => { const a = document.activeElement; return a && a.closest('#view') && /INPUT|TEXTAREA|SELECT/.test(a.tagName); };
window.addEventListener('storage', e => {
  if (e.key !== KEY) return; load();
  if (!typing()) { render(); if (current() === 'mensajes') scrollChat(); } else { renderBar(); renderAlarm(); }
  if ($('#dlg').open && $('#dlg').dataset.kind === 'item') openItem($('#dlg').dataset.id);
});
setInterval(() => { if (S.crisis.active) document.querySelectorAll('[data-clock]').forEach(x => { x.textContent = clock(Date.now() - S.crisis.start); }); }, 1000);
setInterval(() => { if (!typing() && !$('#app').hidden && !$('#dlg').open) { if (current() === 'control') renderQueue(); else if (['tablero', 'equipos', 'puesto'].includes(current())) render(); } }, 30000);
window.addEventListener('hashchange', () => { ui.confirm = null; ui.sos = false; route(); });

/* ---------------- SITIO PÚBLICO ---------------- */
function renderSite() {
  $('#siteAreas').innerHTML = S.areas.map(a => `<div class="acard ${a.id === 'control' ? 'ctrl' : ''}"><h3>${esc(a.full)}</h3><p>${esc(a.mission)}</p></div>`).join('');
}
const fig = $('#heroFig');
function drawHero() {
  const W = fig.clientWidth, H = fig.clientHeight; if (!W) return;
  const ins = ['Llamadas', 'Medios', 'Redes', 'Autoridades', 'Comunidad', 'Campo'];
  const outs = S.areas.filter(a => a.id !== 'control').map(a => a.name);
  const tw = s => s.length * 7.6 + 26, ph = 32, wide = W >= 560;
  const pill = (x, y, w, t, cls) => `<g class="${cls}"><rect x="${x}" y="${y}" width="${w}" height="${ph}" rx="16" fill="#1f2428" stroke="#3a4148"/><text x="${x + w / 2}" y="${y + 21}" text-anchor="middle" fill="#eef1f3" font-size="14">${esc(t)}</text></g>`;
  const motion = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dot = (path, col, i, n) => motion ? `<circle r="4" fill="${col}" visibility="hidden"><set attributeName="visibility" to="visible" begin="${(i / n * 3.2).toFixed(2)}s"/><animateMotion dur="3.2s" begin="${(i / n * 3.2).toFixed(2)}s" repeatCount="indefinite" path="${path}"/></circle>` : '';
  let s = '', paths = [], cx, cy, cw, ch;
  if (wide) {
    cw = Math.min(200, W * .26); ch = 96; cx = W / 2 - cw / 2; cy = H / 2 - ch / 2;
    const gapIn = (H - 40) / ins.length, gapOut = (H - 40) / outs.length, wi = Math.max(...ins.map(tw)), wo = Math.max(...outs.map(tw));
    ins.forEach((t, i) => { const y = 20 + gapIn * (i + .5) - ph / 2, x2 = wi, p = `M${x2},${y + ph / 2} C${(x2 + cx) / 2},${y + ph / 2} ${(x2 + cx) / 2},${H / 2} ${cx},${H / 2}`;
      paths.push(`<path d="${p}" fill="none" stroke="#4a535b" stroke-width="1.5"/>` + dot(p, '#9fb4ff', i, ins.length)); s += pill(wi - tw(t), y, tw(t), t, 'in'); });
    outs.forEach((t, i) => { const y = 20 + gapOut * (i + .5) - ph / 2, x1 = W - wo, p = `M${cx + cw},${H / 2} C${(cx + cw + x1) / 2},${H / 2} ${(cx + cw + x1) / 2},${y + ph / 2} ${x1},${y + ph / 2}`;
      paths.push(`<path d="${p}" fill="none" stroke="#4a535b" stroke-width="1.5"/>` + dot(p, '#ff5247', i, outs.length)); s += pill(x1, y, tw(t), t, 'out'); });
  } else {
    const cols = 3, cwid = (W - 16) / cols, rowH = ph + 10;
    cw = Math.min(220, W * .7); ch = 76; cx = W / 2 - cw / 2;
    const inRows = Math.ceil(ins.length / cols), outRows = Math.ceil(outs.length / cols);
    const topEnd = inRows * rowH, outStart = H - outRows * rowH; cy = (topEnd + outStart) / 2 - ch / 2;
    const place = (list, y0, cls, toCenter, col) => list.forEach((t, i) => {
      const r = Math.floor(i / cols), inRow = Math.min(cols, list.length - r * cols), c = i % cols, w = Math.min(cwid - 8, tw(t));
      const x = W / 2 + (c - (inRow - 1) / 2) * cwid - w / 2, y = y0 + r * rowH, mx = x + w / 2;
      const p = toCenter ? `M${mx},${y + ph} C${mx},${cy - 10} ${W / 2},${y + ph + 20} ${W / 2},${cy}` : `M${W / 2},${cy + ch} C${W / 2},${y - 20} ${mx},${cy + ch + 10} ${mx},${y}`;
      paths.push(`<path d="${p}" fill="none" stroke="#4a535b" stroke-width="1.2"/>` + dot(p, col, i, list.length)); s += pill(x, y, w, t, cls);
    });
    place(ins, 0, 'in', true, '#9fb4ff'); place(outs, outStart, 'out', false, '#ff5247');
  }
  const center = `<rect x="${cx}" y="${cy}" width="${cw}" height="${ch}" rx="14" fill="#d8201a"/>
    <text x="${W / 2}" y="${cy + ch / 2 - 4}" text-anchor="middle" fill="#fff" font-size="20" font-weight="700" font-family="Inter Tight,Inter,sans-serif" style="stroke:none">Control Room</text>
    <text x="${W / 2}" y="${cy + ch / 2 + 18}" text-anchor="middle" fill="#ffe1de" font-size="14" style="stroke:none">verifica y prioriza</text>`;
  const lbl = wide ? `<text x="0" y="12" fill="#9ea8b1" font-size="13">Entra información</text><text x="${W}" y="12" text-anchor="end" fill="#9ea8b1" font-size="13">Sale a cada área</text>` : '';
  fig.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="La información entra al Control Room y sale hacia cada área">${lbl}${paths.join('')}${s}${center}</svg>`;
}
const heroRO = new ResizeObserver(drawHero); heroRO.observe(fig);

/* ---------------- INICIO ---------------- */
load(); save(); route();
}
