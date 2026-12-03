/* MATZAV — Sala de crisis comunitaria. Sitio público + app interna (tablero, Control Room,
   áreas con checklists y tareas, decisiones, bitácora). Datos en localStorage; ver README. */
{
const KEY = 'matzav.v1', MEKEY = 'matzav.me';
const PRI = { 1: { l: 'Crítica', sla: 5 }, 2: { l: 'Alta', sla: 15 }, 3: { l: 'Media', sla: 60 }, 4: { l: 'Baja', sla: 0 } };
const ST = { nuevo: 'Nuevo', verificando: 'Verificando', asignado: 'Asignado', curso: 'En curso', resuelto: 'Resuelto', descartado: 'Descartado' };
const CLOSED = ['resuelto', 'descartado'], TRIAGE = ['nuevo', 'verificando'];
const VER = { sin: 'Sin verificar', ok: 'Confirmado', falso: 'Falso / rumor' };
const SOURCES = ['Llamada externa', 'Medios', 'Redes sociales', 'Responsable de área', 'Autoridades', 'Comunidad (web)', 'Otro'];
const LEVELS = { 0: 'Normal', 1: 'Atención', 2: 'Alerta', 3: 'Crisis' };
const PHASES = { act: 'Activación', resp: 'Respuesta', cierre: 'Cierre' };
const APPV = ['tablero', 'control', 'areas', 'decisiones', 'bitacora', 'gestion'];

let S, me = null;
const ui = { filter: 'open', pri: '', area: '', q: '', confirm: null, logq: '' };
const $ = s => document.querySelector(s);
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };

function load() {
  let d = null; try { d = JSON.parse(store.get(KEY)); } catch (e) {}
  S = d && d.v === 1 ? d : window.MATZAV_SEED();
  try { me = JSON.parse(store.get(MEKEY)); } catch (e) { me = null; }
}
function save() { S.updatedAt = Date.now(); store.set(KEY, JSON.stringify(S)); }
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const area = id => S.areas.find(a => a.id === id);
const aname = id => (area(id) || {}).name || id;
const whoami = () => me ? `${me.name} · ${aname(me.area)}` : 'Sin identificar';
const log = (text, who) => S.log.push({ ts: Date.now(), who: who || whoami(), text });
const hhmm = ts => new Date(ts).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
const isOpen = it => !CLOSED.includes(it.status);
function ago(ts) { const m = Math.round((Date.now() - ts) / 60000); if (m < 1) return 'recién'; if (m < 60) return `hace ${m} min`; return `hace ${Math.floor(m / 60)} h ${m % 60} min`; }
function clock(ms) { const s = Math.max(0, Math.floor(ms / 1000)), p = n => String(n).padStart(2, '0'); return `${p(Math.floor(s / 3600))}:${p(Math.floor(s % 3600 / 60))}:${p(s % 60)}`; }
/* Plazo de triage: tiempo máximo para que una entrada tenga área responsable. */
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

/* ---------------- ROUTER ---------------- */
function route() {
  const h = location.hash.slice(1) || 'inicio';
  const isApp = APPV.includes(h) || h.startsWith('area-');
  $('#site').hidden = isApp; $('#app').hidden = !isApp;
  if (!isApp) { renderSite(); const t = h !== 'inicio' && document.getElementById(h); t ? t.scrollIntoView() : window.scrollTo(0, 0); return; }
  render(); window.scrollTo(0, 0);
  if (!me) identity();
}
function current() { return location.hash.slice(1); }
function render() {
  if ($('#app').hidden) return;
  renderBar();
  const v = current(), tab = v.startsWith('area-') ? 'areas' : v;
  const triage = S.items.filter(i => TRIAGE.includes(i.status)).length, dec = S.items.filter(i => i.decide && isOpen(i)).length;
  document.querySelectorAll('#tabs a').forEach(a => {
    a.classList.toggle('on', a.dataset.tab === tab);
    const n = a.dataset.tab === 'control' ? triage : a.dataset.tab === 'decisiones' ? dec : 0;
    a.innerHTML = esc(a.textContent.replace(/\d+$/, '').trim()) + (n ? `<span class="cnt">${n}</span>` : '');
  });
  const V = { tablero: vTablero, control: vControl, areas: vAreas, decisiones: vDecisiones, bitacora: vBitacora, gestion: vGestion };
  $('#view').innerHTML = v.startsWith('area-') ? vArea(v.slice(5)) : (V[v] || vTablero)();
  if (v === 'control') renderQueue();
}
function renderBar() {
  const c = S.crisis, lv = c.active ? c.level : 0, el = $('#statusbar');
  el.className = 'statusbar l' + lv;
  el.innerHTML = `<a class="brand" href="#inicio" aria-label="Sitio público"><span class="mark">מצב</span></a>
    <div class="title">${c.active ? esc(c.title) : 'Sin crisis activa'}<small>${c.active ? `Fase de ${PHASES[c.phase].toLowerCase()}, desde las ${hhmm(c.start)}` : 'Comité en guardia'}</small></div>
    <span class="lvl">${LEVELS[lv]}</span>
    ${c.active ? `<span class="clock" data-clock>${clock(Date.now() - c.start)}</span>` : ''}
    <button class="who" data-act="who">${me ? `${esc(me.name)}<span class="wa"> · ${esc(aname(me.area))}</span>` : 'Identificarme'}</button>`;
}

/* ---------------- TABLERO ---------------- */
const pp = it => `<span class="pp p${it.pri}">P${it.pri}</span>`;
const mini = it => `<button class="mini" data-act="item" data-id="${it.id}"><span class="t">${pp(it)}${esc(it.title)}</span><span class="m">${hhmm(it.ts)} · ${ST[it.status]} · ${it.areas.length ? esc(it.areas.map(aname).join(', ')) : 'Sin asignar'}</span></button>`;
function vTablero() {
  const c = S.crisis, open = S.items.filter(isOpen), late = S.items.filter(i => (sla(i) || {}).late);
  const dec = sortItems(open.filter(i => i.decide)), hot = sortItems(open.filter(i => i.pri <= 2)).slice(0, 6);
  const lv = c.active ? c.level : 0;
  return `<div class="board">
    <section class="readout l${lv}">
      <div><div class="lvlname">${c.active ? 'Nivel ' + lv + ': ' + LEVELS[lv] : 'Sin crisis activa'}</div><div style="opacity:.85">${c.active ? esc(c.title) : 'Activá una crisis desde Gestión cuando haga falta.'}</div></div>
      ${c.active ? `<div><div class="big" data-clock>${clock(Date.now() - c.start)}</div><div style="opacity:.85">transcurrido desde las ${hhmm(c.start)} · fase de ${PHASES[c.phase].toLowerCase()}</div></div>` : ''}
      <div class="figs">
        <div><b>${open.length}</b><span>entradas abiertas</span></div>
        <div><b>${open.filter(i => i.pri === 1).length}</b><span>críticas (P1)</span></div>
        <div><b class="${late.length ? 'pulse' : ''}">${late.length}</b><span>sin asignar fuera de plazo</span></div>
        <div><b>${dec.length}</b><span>esperan decisión</span></div>
      </div>
    </section>
    <section class="strips" aria-label="Avance por área">
      ${S.areas.map(a => { const p = pct(a), n = open.filter(i => i.areas.includes(a.id)).length, t = S.tasks.filter(x => x.area === a.id && !x.done).length;
        return `<a class="strip" href="#area-${a.id}"><span class="nm">${esc(a.name)}<small>${esc(a.lead)}</small></span><span class="bar" title="${p}% del checklist"><i style="width:${p}%"></i></span><span class="meta">${p}% · ${n ? `<b>${n}</b>` : 0} abiertas · ${t} tareas</span></a>`; }).join('')}
    </section>
  </div>
  <div class="cols cols3">
    <section class="sec"><h2>Para decidir <small>Presidencia</small></h2>${dec.map(mini).join('') || '<p class="empty">Nada pendiente de decisión.</p>'}</section>
    <section class="sec"><h2>Críticas y altas <small><a href="#control">Control Room</a></small></h2>${hot.map(mini).join('') || '<p class="empty">Sin entradas P1 o P2 abiertas.</p>'}</section>
    <section class="sec"><h2>Últimas decisiones <small><a href="#decisiones">Todas</a></small></h2>${S.decisions.slice(-3).reverse().map(decHtml).join('') || '<p class="empty">Todavía no hay decisiones registradas.</p>'}</section>
  </div>`;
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
    <p class="small mute" style="margin:0">Entró a las ${hhmm(it.ts)} (${ago(it.ts)}) por ${esc(it.source)}${it.reporter ? ` · Reportó: ${esc(it.reporter)}` : ''}${it.contact ? ` · Tel: <span class="nowrap">${esc(it.contact)}</span>` : ''}${it.location ? ` · Lugar: ${esc(it.location)}` : ''}</p>
    <div class="grid2"><div><label for="d-pri">Prioridad</label><select id="d-pri" data-f="pri">${opts(Object.fromEntries([1, 2, 3, 4].map(p => [p, `P${p} ${PRI[p].l}`])), it.pri)}</select></div>
      <div><label for="d-st">Estado</label><select id="d-st" data-f="status">${opts(ST, it.status)}</select></div></div>
    <fieldset class="seg"><legend>Verificación</legend>${Object.entries(VER).map(([k, v]) => `<label><input type="radio" name="d-ver" data-f="ver" value="${k}" ${it.ver === k ? 'checked' : ''}> ${v}</label>`).join('')}</fieldset>
    <div><label>Áreas responsables</label><div class="checkset" style="margin-top:6px">${areaChecks('d-areas', it.areas).replace(/type="checkbox"/g, 'type="checkbox" data-f="areas"')}</div></div>
    <label class="ck" style="border:0;padding:0"><input type="checkbox" data-f="decide" ${it.decide ? 'checked' : ''}><span>Requiere decisión de Presidencia</span></label>
    <div class="notes"><h3>Novedades</h3>${it.notes.map(n => `<div class="n">${esc(n.text)}<small>${hhmm(n.ts)} · ${esc(n.by)}</small></div>`).join('') || '<p class="mute small">Sin novedades todavía.</p>'}
      <form class="addrow" data-form="note"><input id="d-note" placeholder="Agregar novedad o resultado de verificación" required aria-label="Novedad"><button class="btn small" type="submit">Agregar</button></form></div>
    <form data-form="task"><h3>Crear tarea para un área</h3><div class="addrow" style="flex-wrap:wrap"><select id="d-ta" style="width:auto" aria-label="Área">${S.areas.map(a => `<option value="${a.id}" ${it.areas[0] === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select><input id="d-tt" placeholder="Qué tiene que hacer" required aria-label="Tarea" style="flex:1 1 200px"><button class="btn small" type="submit">Crear</button></div></form>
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
  <div class="area-grid">${S.areas.map(a => { const p = pct(a); return `<a class="acard ${a.id === 'control' ? 'ctrl' : ''}" href="#area-${a.id}">
    <h3>${esc(a.full)}</h3><p>${esc(a.lead)} · <span class="nowrap">${esc(a.phone)}</span></p>
    <span class="bar" style="margin:8px 0 2px"><i style="width:${p}%"></i></span>
    <p>${p}% del checklist · ${open.filter(i => i.areas.includes(a.id)).length} entradas · ${S.tasks.filter(t => t.area === a.id && !t.done).length} tareas</p></a>`; }).join('')}</div>`;
}
function vArea(id) {
  const a = area(id); if (!a) return '<p class="empty">Área no encontrada. <a href="#areas">Volver</a></p>';
  const p = pct(a), items = sortItems(S.items.filter(i => i.areas.includes(id) && isOpen(i))), tasks = S.tasks.filter(t => t.area === id);
  return `<p style="margin:0 0 10px"><a href="#areas">← Todas las áreas</a></p>
  <div class="ahead"><div><h1 style="font-size:clamp(28px,4vw,44px)">${esc(a.full)}</h1><p style="max-width:44em">${esc(a.mission)}</p>
    <p class="small mute" style="margin:0">Responsable: <strong style="color:var(--ink)">${esc(a.lead)}</strong> · <span class="nowrap">${esc(a.phone)}</span></p></div>
    <div class="bigpct">${p}%<small>checklist a la fecha</small></div></div>
  <div class="cols">
    <section class="checks panel">${Object.entries(PHASES).map(([ph, l]) => { const list = a.checklist.filter(c => c.phase === ph);
      return `<h3>${l} · ${list.filter(c => c.done).length}/${list.length}${S.crisis.phase === ph ? ' · fase actual' : ''}</h3>` + list.map(c => `<label class="ck ${c.done ? 'done' : ''}"><input type="checkbox" data-ck="${a.id}:${c.id}" ${c.done ? 'checked' : ''}><span><span class="tx">${esc(c.text)}</span>${c.done ? `<small>${hhmm(c.at)} · ${esc(c.by)}</small>` : ''}</span></label>`).join(''); }).join('')}
    </section>
    <div>
      <section class="sec"><h2>Tareas <small>${tasks.filter(t => !t.done).length} pendientes</small></h2>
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
        <p class="small mute" style="margin:6px 0 0">Cada área afectada recibe una tarea con el texto de la decisión.</p>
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
        ${confirmBox('close', 'La crisis pasa a "Normal". Las entradas, decisiones y la bitácora se conservan.', 'Sí, cerrar')}`
      : `<h2 style="font-size:20px">Activar una crisis</h2>
        <form class="form" data-form="activate"><label for="g-new">Nombre de la crisis</label><input id="g-new" required placeholder="Ej.: Amenaza en institución del barrio norte">
        <label for="g-newlvl">Nivel</label><select id="g-newlvl">${opts({ 1: '1 · Atención', 2: '2 · Alerta', 3: '3 · Crisis' }, 3)}</select>
        <p class="small mute">Se vacían la cola, las tareas, las decisiones y la bitácora, y los checklists vuelven a cero. Exportá antes si querés conservar la crisis anterior.</p>
        <button class="btn red" type="submit">Activar crisis</button></form>`}
    </section>
    <section class="panel">
      <h2 style="font-size:20px">Mi identidad en este dispositivo</h2>
      <p>${esc(whoami())}</p><button class="btn line small" data-act="who">Cambiar</button>
      <h2 style="font-size:20px;margin-top:24px">Datos</h2>
      <p class="small mute">Por ahora los datos viven en este navegador y se sincronizan entre pestañas del mismo equipo. Para que todo el comité vea lo mismo desde distintos teléfonos hace falta conectar la base compartida (ver README).</p>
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
  const d = $('#dlg'); d.dataset.kind = 'who';
  $('#dlgBody').innerHTML = `<div class="dh"><h2>¿Quién está usando este dispositivo?</h2>${me ? '<button class="x" data-act="close" aria-label="Cerrar">×</button>' : ''}</div>
  <form class="db form" data-form="who"><p class="mute" style="margin:0">Tu nombre y área quedan en cada acción de la bitácora.</p>
    <label for="w-name">Nombre</label><input id="w-name" required value="${esc(me ? me.name : '')}" autocomplete="name">
    <label for="w-area">Área</label><select id="w-area">${S.areas.map(a => `<option value="${a.id}" ${me && me.area === a.id ? 'selected' : ''}>${esc(a.full)}</option>`).join('')}</select>
    <button class="btn" type="submit">Entrar</button></form>`;
  if (!d.open) d.showModal();
}
function sitrepText() {
  const c = S.crisis, open = sortItems(S.items.filter(isOpen)), now = Date.now();
  const L = [`PARTE DE SITUACIÓN · ${new Date(now).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })}`,
    c.active ? `${c.title}\nNivel ${c.level} (${LEVELS[c.level]}) · Fase de ${PHASES[c.phase].toLowerCase()} · ${clock(now - c.start)} transcurrido` : 'Sin crisis activa', '',
    `Entradas: ${S.items.length} en total, ${open.length} abiertas, ${open.filter(i => i.pri === 1).length} críticas.`, '', 'ABIERTAS POR PRIORIDAD'];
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
  <div class="db"><p class="small mute" style="margin:0">Para leer en la reunión de situación o pegar en el grupo del comité. Solo incluye información ya registrada.</p>
  <pre class="sitrep" id="sitrep">${esc(sitrepText())}</pre><div><button class="btn" data-act="copy-sitrep">Copiar</button> <span class="small mute" id="copied"></span></div></div>`;
  if (!d.open) d.showModal();
  log('Se generó un parte de situación'); save();
}
function copy(text, out) {
  const ok = () => { if (out) out.textContent = 'Copiado.'; }, fail = () => { if (out) out.textContent = 'No se pudo copiar: seleccioná el texto y copialo a mano.'; };
  try { navigator.clipboard.writeText(text).then(ok, fail); } catch (e) { fail(); }
}

/* ---------------- EVENTOS ---------------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const act = b.dataset.act;
  if (act === 'item') openItem(b.dataset.id);
  else if (act === 'close') $('#dlg').close();
  else if (act === 'who') identity();
  else if (act === 'sitrep') sitrep();
  else if (act === 'copy-sitrep') copy(sitrepText(), $('#copied'));
  else if (act === 'copylog') { copy(S.log.map(l => `${hhmm(l.ts)}  ${l.text}  (${l.who})`).join('\n'), null); b.textContent = 'Copiado'; }
  else if (act === 'filter') { ui.filter = b.dataset.v; document.querySelectorAll('#filters .chipbtn').forEach(x => x.classList.toggle('on', x === b)); renderQueue(); }
  else if (act.startsWith('ask-')) { ui.confirm = act.slice(4); render(); }
  else if (act === 'cancel') { ui.confirm = null; render(); }
  else if (act === 'do-close') { S.crisis.active = false; S.crisis.level = 0; log('Crisis cerrada. Nivel: Normal.'); ui.confirm = null; save(); render(); }
  else if (act === 'do-reset') { S = window.MATZAV_SEED(); ui.confirm = null; save(); render(); }
  else if (act === 'export') {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' }));
    a.download = `matzav-${new Date().toISOString().slice(0, 16).replace(':', '')}.json`; a.click();
  }
});
document.addEventListener('change', e => {
  const t = e.target;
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
  if (t.dataset.lead) { const a = area(t.dataset.lead); a[t.dataset.k] = t.value; log(`${a.name}: ${t.dataset.k === 'lead' ? 'responsable' : 'teléfono'} → ${t.value}`); save(); renderBar(); return; }
  if (t.id === 'f-pri') { ui.pri = t.value; renderQueue(); }
  if (t.id === 'f-area') { ui.area = t.value; renderQueue(); }
  if (t.id === 'g-import' && t.files[0]) {
    t.files[0].text().then(txt => { const d = JSON.parse(txt); if (d.v !== 1 || !Array.isArray(d.items)) throw 0; S = d; log('Datos importados desde archivo'); save(); render(); })
      .catch(() => { const p = document.createElement('p'); p.className = 'confirm small'; p.textContent = 'Ese archivo no es una exportación válida de MATZAV.'; t.closest('section').append(p); });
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
    const it = { id: uid(), ts: Date.now(), updatedAt: Date.now(), source: 'Comunidad (web)', pri: +(checked('urg')[0] || 3), status: 'nuevo', ver: 'sin',
      title: what.length > 90 ? what.slice(0, 87) + '…' : what, detail: what, reporter: 'Formulario web: ' + val('pf-name').trim(), contact: val('pf-phone').trim(), location: val('pf-where').trim(), areas: [], decide: false, notes: [] };
    S.items.push(it); log(`Nueva entrada P${it.pri} desde el sitio: ${it.title}`, 'Sitio público'); save();
    f.reset(); $('#pf-ok').hidden = false; return;
  }
  if (f.id === 'intake') {
    const it = { id: uid(), ts: Date.now(), updatedAt: Date.now(), source: val('in-src'), pri: +(checked('in-pri')[0] || 3), ver: checked('in-ver')[0] || 'sin',
      title: val('in-title').trim(), detail: val('in-detail').trim(), reporter: val('in-rep').trim(), contact: val('in-contact').trim(), location: val('in-loc').trim(),
      areas: checked('in-areas'), decide: $('#in-dec').checked, notes: [] };
    it.status = it.areas.length ? 'asignado' : 'nuevo';
    S.items.push(it); log(`Nueva entrada P${it.pri}: ${it.title}${it.areas.length ? ' → ' + it.areas.map(aname).join(', ') : ''}`); save(); render(); return;
  }
  if (f.dataset.form === 'note' || f.dataset.form === 'task') {
    const it = S.items.find(i => i.id === $('#dlg').dataset.id); if (!it) return;
    if (f.dataset.form === 'note') { const tx = val('d-note').trim(); if (!tx) return; it.notes.push({ ts: Date.now(), by: whoami(), text: tx }); log(`Novedad en «${it.title}»: ${tx}`); }
    else { const tx = val('d-tt').trim(), ar = val('d-ta'); if (!tx) return; S.tasks.push({ id: uid(), area: ar, text: tx, done: false, ts: Date.now(), from: it.id });
      if (!it.areas.includes(ar)) it.areas.push(ar); if (it.status === 'nuevo') it.status = 'asignado'; log(`Tarea para ${aname(ar)}: ${tx}`); }
    it.updatedAt = Date.now(); save(); render(); openItem(it.id); return;
  }
  if (f.dataset.form === 'newtask') { const tx = val('nt').trim(); if (!tx) return; S.tasks.push({ id: uid(), area: f.dataset.area, text: tx, done: false, ts: Date.now(), from: '' }); log(`Tarea para ${aname(f.dataset.area)}: ${tx}`); save(); render(); return; }
  if (f.dataset.form === 'decision') {
    const d = { id: uid(), ts: Date.now(), text: val('dc-text').trim(), why: val('dc-why').trim(), by: whoami(), areas: checked('dc-areas') }; if (!d.text) return;
    S.decisions.push(d); d.areas.forEach(a => S.tasks.push({ id: uid(), area: a, text: 'Ejecutar decisión: ' + d.text, done: false, ts: d.ts, from: '' }));
    const it = S.items.find(i => i.id === val('dc-item')); if (it) { it.decide = false; it.notes.push({ ts: d.ts, by: d.by, text: 'Decisión: ' + d.text }); it.updatedAt = d.ts; }
    log(`Decisión: ${d.text}`); save(); render(); return;
  }
  if (f.dataset.form === 'activate') {
    const title = val('g-new').trim(); if (!title) return; const lvl = +val('g-newlvl') || 3;
    S.items = []; S.tasks = []; S.decisions = []; S.log = [];
    S.areas.forEach(a => a.checklist.forEach(c => { c.done = false; c.by = ''; c.at = 0; }));
    S.crisis = { active: true, title, level: lvl, phase: 'act', start: Date.now() };
    log(`Crisis activada: ${title}. Nivel: ${LEVELS[lvl]}.`); save(); location.hash = 'tablero'; render(); return;
  }
  if (f.dataset.form === 'who') { me = { name: val('w-name').trim() || 'Sin nombre', area: val('w-area') }; store.set(MEKEY, JSON.stringify(me)); $('#dlg').close(); render(); }
});
$('#dlg').addEventListener('cancel', e => { if (!me && $('#dlg').dataset.kind === 'who') e.preventDefault(); });
$('#dlg').addEventListener('click', e => { if (e.target === $('#dlg') && (me || $('#dlg').dataset.kind !== 'who')) $('#dlg').close(); });

/* Otra pestaña cambió los datos, o pasa el tiempo: refrescar sin pisar lo que el usuario está escribiendo. */
const typing = () => { const a = document.activeElement; return a && a.closest('#view') && /INPUT|TEXTAREA|SELECT/.test(a.tagName); };
window.addEventListener('storage', e => { if (e.key === KEY) { load(); if (!typing()) render(); if ($('#dlg').open && $('#dlg').dataset.kind === 'item') openItem($('#dlg').dataset.id); } });
setInterval(() => { if (S.crisis.active) document.querySelectorAll('[data-clock]').forEach(x => { x.textContent = clock(Date.now() - S.crisis.start); }); }, 1000);
setInterval(() => { if (!typing() && !$('#app').hidden) { if (current() === 'control') renderQueue(); else if (current() === 'tablero') render(); } }, 30000);
window.addEventListener('hashchange', () => { ui.confirm = null; route(); });

/* ---------------- SITIO PÚBLICO ---------------- */
function renderSite() {
  $('#siteAreas').innerHTML = S.areas.map(a => `<div class="acard ${a.id === 'control' ? 'ctrl' : ''}"><h3>${esc(a.full)}</h3><p>${esc(a.mission)}</p></div>`).join('');
}
const fig = $('#heroFig');
function drawHero() {
  const W = fig.clientWidth, H = fig.clientHeight; if (!W) return;
  const ins = ['Llamadas', 'Medios', 'Redes', 'Autoridades', 'Comunidad', 'Áreas'];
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
