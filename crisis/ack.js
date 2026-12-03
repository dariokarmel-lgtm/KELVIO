/* Página de confirmación de alerta (link del SMS / WhatsApp / push). Archivo aparte por la política de seguridad (CSP). */
(() => {
  const t = new URLSearchParams(location.search).get('t'), API = '/.netlify/functions/alert-ack', $ = id => document.getElementById(id);
  const LBL = { recibido: 'Recibido', camino: 'En camino', sitio: 'En posición', nodisp: 'No disponible' };
  const show = (cls, msg) => { const o = $('out'); o.className = cls; o.textContent = msg; };
  const mark = st => document.querySelectorAll('#btns button').forEach(b => b.setAttribute('aria-pressed', b.dataset.st === st));
  if (!t) { $('title').textContent = 'Link incompleto'; show('err', 'Abrí el link completo que llegó en el mensaje.'); return; }
  fetch(API + '?t=' + encodeURIComponent(t)).then(r => r.json().then(d => ({ ok: r.ok, d }))).then(({ ok, d }) => {
    if (!ok) { $('title').textContent = 'No se pudo abrir la alerta'; show('err', d.error || 'Probá de nuevo en unos minutos.'); return; }
    $('kind').textContent = 'Alerta ' + d.typeName.toLowerCase();
    $('title').textContent = d.title; $('text').textContent = d.text || '';
    $('meta').textContent = `Para ${d.name} · enviada a las ${new Date(d.ts).toLocaleTimeString('es-PY', { hour: '2-digit', minute: '2-digit' })}`;
    $('btns').hidden = false;
    if (d.current) { mark(d.current.st); show('ok', 'Ya respondiste: ' + LBL[d.current.st] + '. Podés cambiar tu respuesta.'); }
  }).catch(() => { $('title').textContent = 'Sin conexión'; show('err', 'No hay señal de datos. Respondé el SMS con 1 Recibido, 2 En camino, 3 En posición o 4 No disponible.'); });
  $('btns').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    document.querySelectorAll('#btns button').forEach(x => { x.disabled = true; });
    fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ t, st: b.dataset.st }) })
      .then(r => r.json().then(d => ({ ok: r.ok, d }))).then(({ ok, d }) => { ok ? (mark(b.dataset.st), show('ok', 'Enviado a la sala: ' + d.label + '.')) : show('err', d.error || 'No se pudo enviar.'); })
      .catch(() => show('err', 'Sin conexión. Respondé el SMS con el número de tu respuesta.'))
      .finally(() => document.querySelectorAll('#btns button').forEach(x => { x.disabled = false; }));
  });
})();
