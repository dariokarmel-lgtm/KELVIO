/* PEC · acceso seguro (solo en modo nube). Tres llaves, ninguna alcanza sola:
   1. Código por email (solo emails cargados en el padrón por un administrador).
   2. Primera vez: código de activación que da un administrador en mano o por teléfono, y con él se
      registra la huella / rostro del teléfono (passkey WebAuthn). Quien entre al email de otra persona
      no puede registrar su propio teléfono.
   3. Desde ahí se entra con la huella. Una sesión abierta solo con el email NO ve datos (lo exige la
      base de datos). Cada 30 días se vuelve a pedir la huella.
   La app se bloquea al abrirla y tras unos minutos sin uso: se desbloquea con la huella.
   Si llega una alerta con la app bloqueada, suena igual y pide desbloquear para responder. */
window.PECAuth = (() => {
  const CFG = window.PEC_CONFIG || {}, D = window.PECData, sb = D && D.sb;
  const API = '/.netlify/functions/';
  const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const WA = window.SimpleWebAuthnBrowser;
  const PKKEY = 'pec.pk', NAMEKEY = 'pec.name', ACTKEY = 'pec.active';
  let session = null, member = null, locked = false, gate = null, resolveReady = null, onUnlock = () => {}, email = '', st = null;

  /* ---------- helpers ---------- */
  async function api(name, body, method) {
    const { data } = await sb.auth.getSession();
    const r = await fetch(API + name, { method: method || 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, data.session ? { Authorization: 'Bearer ' + data.session.access_token } : {}), body: body ? JSON.stringify(body) : undefined });
    let d = {}; try { d = await r.json(); } catch (e) {}
    if (!r.ok) { const err = new Error(d.error || `Error ${r.status}`); err.status = r.status; err.code = d.code; throw err; }
    return d;
  }
  const webauthn = () => !!(WA && window.PublicKeyCredential);
  let pkAvail = null;
  async function platformAuth() {
    if (pkAvail !== null) return pkAvail;
    try { pkAvail = !!(webauthn() && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch (e) { pkAvail = false; }
    return pkAvail;
  }
  const deviceName = () => { const u = navigator.userAgent; return /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows' : 'Este dispositivo'; };
  const touch = () => ls.set(ACTKEY, String(Date.now()));
  const idleTooLong = () => CFG.lockMinutes > 0 && Date.now() - (+ls.get(ACTKEY) || 0) > CFG.lockMinutes * 60000;
  const hasPkHere = () => member && ls.get(PKKEY) === member.id;
  const first = () => esc(((member && member.name) || '').split(' ')[0]);
  const netErr = e => e instanceof TypeError || (e && !e.status && !navigator.onLine);

  /* Estado de la cuenta según el servidor: { member, hasPasskeys, verified, requirePasskey, codeState } */
  async function status() {
    st = await api('passkey', { action: 'status' });
    member = Object.assign({}, member && member.id === st.member.id ? member : {}, st.member);
    ls.set(NAMEKEY, st.member.name);
    return st;
  }
  async function loadMember() {   // fila completa (solo con sesión verificada; la base no la muestra antes)
    const { data } = await sb.from('members').select('*').eq('user_id', session.user.id).eq('active', true).maybeSingle();
    if (data) member = data;
    return member;
  }

  /* ---------- pantalla de acceso ---------- */
  function show(html) {
    if (!gate) { gate = document.createElement('div'); gate.id = 'gate'; gate.className = 'gate'; gate.setAttribute('role', 'dialog'); gate.setAttribute('aria-modal', 'true'); document.body.append(gate); }
    gate.innerHTML = `<div class="gate-in"><p class="gate-brand"><img class="logo" src="img/pec-logo.jpg" alt=""><span>PEC · Plan de Emergencia Comunitario<small>Comunidad Judía del Paraguay</small></span></p>${html}</div>`;
    gate.hidden = false; document.documentElement.classList.add('gated');
    const f = gate.querySelector('input,button.primary'); if (f) setTimeout(() => f.focus(), 30);
  }
  function hide() { if (gate) gate.hidden = true; document.documentElement.classList.remove('gated'); }
  const msg = (t, bad) => { const o = gate && gate.querySelector('.gate-msg'); if (o) { o.textContent = t; o.classList.toggle('bad', !!bad); } };
  const busy = (b, on, label) => { if (!b) return; b.disabled = on; if (on && label) { b.dataset.l = b.dataset.l || b.textContent; b.textContent = label; } else if (!on && b.dataset.l) b.textContent = b.dataset.l; };
  const LOST = '¿Perdiste o cambiaste el teléfono? Pedile a un administrador del PEC que restablezca tu acceso: te da un código de activación nuevo y tu teléfono anterior deja de servir.';

  function screenLogin(note) {
    const pk = webauthn();
    show(`<h1>Ingresar</h1>
      ${note ? `<p class="gate-note">${esc(note)}</p>` : ''}
      ${pk ? `<button class="btn red big primary" data-g="pk-login">Entrar con huella o rostro</button>
        <p class="gate-or">¿Primera vez o teléfono nuevo? Entrá con tu email</p>` : '<p>Te mandamos un código a tu email.</p>'}
      <form class="form" data-g="otp-send"><label for="g-email">Email registrado en el PEC</label>
        <input id="g-email" type="email" autocomplete="email" required value="${esc(email || ls.get('pec.email') || '')}">
        <button class="btn ${pk ? 'line' : 'red'} big" type="submit">Mandarme el código</button></form>
      <p class="gate-msg" aria-live="polite"></p>
      <p class="small gate-foot"><a href="#inicio">Volver al sitio</a></p>`);
  }
  function screenCode() {
    show(`<h1>Revisá tu email</h1><p>Mandamos un código a <strong>${esc(email)}</strong>. Vence en 10 minutos.</p>
      <form class="form" data-g="otp-verify"><label for="g-code">Código del email</label>
        <input id="g-code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,10}" maxlength="10" required class="code">
        <button class="btn red big" type="submit">Continuar</button></form>
      <p class="gate-msg" aria-live="polite"></p>
      <p class="small gate-foot"><button class="lnk" data-g="back">Usar otro email</button> · <button class="lnk" data-g="resend">Reenviar código</button></p>`);
  }
  /* Primera huella: pide el código de activación del administrador. */
  async function screenEnroll() {
    const plat = await platformAuth(), optional = st && !st.requirePasskey;
    if (!webauthn()) {
      show(`<h1>Hola, ${first()}</h1><p>Este navegador no permite registrar huella ni rostro. Para entrar al PEC usá el navegador del teléfono (Safari en iPhone, Chrome en Android) con el bloqueo por huella, rostro o PIN activado.</p>
        ${optional ? '<button class="btn red big primary" data-g="skip">Continuar sin huella</button>' : '<button class="btn line big primary" data-g="logout">Salir</button>'}`);
      return;
    }
    const cs = st && st.codeState, codeMsg = { none: 'Todavía no tenés un código de activación.', expired: 'Tu código de activación venció.', locked: 'Tu código se bloqueó por demasiados intentos.' }[cs];
    const needCode = !optional;
    show(`<h1>Activá tu acceso</h1>
      <p>${first()}, vas a registrar la huella o el rostro de este teléfono. Desde ahí entrás al PEC con la huella, sin contraseña, y nadie más puede abrirlo aunque tenga tu email.</p>
      ${!plat ? '<p class="small mute">Este equipo no tiene huella propia: el navegador te va a ofrecer usar tu teléfono (código QR) o una llave de seguridad.</p>' : ''}
      ${needCode ? `${codeMsg ? `<p class="gate-alarm" role="alert">${codeMsg} Pedile uno nuevo a un administrador del PEC.</p>` : ''}
      <form class="form" data-g="enroll"><label for="g-act">Código de activación <span class="mute">(te lo da un administrador)</span></label>
        <input id="g-act" class="code act" required autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="11" placeholder="XXXX-XXXX" pattern="[A-Za-z0-9]{4}-?[A-Za-z0-9]{4}">
        <button class="btn red big" type="submit">Registrar huella / rostro</button></form>`
      : '<button class="btn red big primary" data-g="pk-register">Registrar huella / rostro</button>'}
      <p class="gate-msg" aria-live="polite"></p>
      <p class="small gate-foot">${optional ? '<button class="lnk" data-g="skip">Ahora no</button> · ' : ''}<button class="lnk" data-g="logout">Salir</button></p>`);
  }
  /* La cuenta ya tiene huella: el email solo no alcanza. */
  function screenNeedPasskey(expired) {
    show(`<h1>${expired ? 'Confirmá que sos vos' : `Hola, ${first()}`}</h1>
      <p>${expired ? 'Por seguridad, cada tanto el PEC vuelve a pedir la huella.' : 'Tu cuenta ya tiene huella registrada. Con el código por email solo no alcanza: entrá con la huella o el rostro del teléfono que registraste.'}</p>
      <button class="btn red big primary" data-g="pk-login">Entrar con huella o rostro</button>
      <p class="gate-msg" aria-live="polite"></p>
      <p class="small mute">${LOST}</p>
      <p class="small gate-foot"><button class="lnk" data-g="logout">Salir</button></p>`);
  }
  function screenLock(alarm) {
    show(`<h1>PEC bloqueado</h1>
      ${alarm ? `<p class="gate-alarm" role="alert">Tenés ${alarm} alerta${alarm > 1 ? 's' : ''} sin responder. Desbloqueá para verla${alarm > 1 ? 's' : ''} y responder.</p>` : `<p>${esc(member ? member.name : '')}</p>`}
      <button class="btn red big primary" data-g="pk-unlock">Desbloquear con huella o rostro</button>
      <p class="gate-msg" aria-live="polite"></p>
      <p class="small gate-foot"><button class="lnk" data-g="logout">Entrar con el email u otra cuenta</button></p>`);
  }
  function screenNotMember(mail) {
    show(`<h1>Sin acceso</h1><p>La cuenta <strong>${esc(mail || (session && session.user.email) || '')}</strong> no está activa en el padrón del PEC. Pedile a un administrador que te dé de alta.</p>
      <button class="btn line big primary" data-g="logout">Salir</button>`);
  }

  /* ---------- acciones ---------- */
  const b64url = u8 => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  /* Sin señal: el teléfono verifica la huella localmente y se reabre la sesión guardada.
     Protege igual contra otra persona que tome el teléfono, que es el objetivo del bloqueo. */
  async function offlineUnlock() {
    const response = await WA.startAuthentication({ optionsJSON: { challenge: b64url(crypto.getRandomValues(new Uint8Array(32))), rpId: location.hostname, userVerification: 'required', allowCredentials: [], timeout: 60000 } });
    const uh = response.response.userHandle;
    if (!uh || atob(uh.replace(/-/g, '+').replace(/_/g, '/')) !== member.id) throw new Error('Esa huella corresponde a otra cuenta. Con señal podés entrar con ella.');
    finish();
  }
  async function passkeyLogin(btn) {
    busy(btn, true, 'Esperando la huella…'); msg('');
    if (member && !navigator.onLine) { try { await offlineUnlock(); } catch (e) { busy(btn, false); msg(e.name === 'NotAllowedError' ? 'Se canceló o no se reconoció la huella.' : e.message, true); } return; }
    try {
      const o = await api('passkey', { action: 'login-options' });
      const response = await WA.startAuthentication({ optionsJSON: o.options });
      const r = await api('passkey', { action: 'login-verify', challengeId: o.challengeId, response });
      if (!r.bound) {   // sesión nueva: se abre con el token de un solo uso y se marca verificada
        let v = await sb.auth.verifyOtp({ token_hash: r.tokenHash, type: 'magiclink' });
        if (v.error) v = await sb.auth.verifyOtp({ token_hash: r.tokenHash, type: 'email' });
        if (v.error) throw v.error;
        session = v.data.session;
        await api('passkey', { action: 'bind', bindId: r.bindId });
      }
      ls.set(PKKEY, r.member); ls.set(NAMEKEY, r.name);
      if (member && member.id && member.id !== r.member) { location.reload(); return; }   // otra persona en este dispositivo
      await after();
    } catch (e) {
      busy(btn, false);
      msg(e && e.name === 'NotAllowedError' ? 'Se canceló o no se reconoció la huella. Probá de nuevo.' : (e.message || 'No se pudo entrar.'), true);
    }
  }
  async function passkeyRegister(btn, code) {
    busy(btn, true, 'Verificando…'); msg('');
    try {
      const o = await api('passkey', { action: 'reg-options', code });
      busy(btn, true, 'Esperando la huella…');
      const response = await WA.startRegistration({ optionsJSON: o.options });
      await api('passkey', { action: 'reg-verify', challengeId: o.challengeId, response, device: deviceName() });
      ls.set(PKKEY, member.id); await after();
    } catch (e) {
      busy(btn, false);
      msg(e && e.name === 'InvalidStateError' ? 'Este teléfono ya estaba registrado: entrá con la huella.' : e && e.name === 'NotAllowedError' ? 'Se canceló. Tocá de nuevo para registrar.' : (e.message || 'No se pudo registrar.'), true);
      if (e && e.code === 'enroll_code') { const i = gate.querySelector('#g-act'); if (i) { i.select(); i.setAttribute('aria-invalid', 'true'); } }
    }
  }
  /* Con sesión de Supabase abierta: decide qué falta (huella, activación) o entra. */
  async function after() {
    try { await status(); }
    catch (e) {
      if (e.status === 403 && e.code !== 'unverified') { screenNotMember(); return; }
      if (netErr(e) && ls.get(PKKEY)) { member = { id: ls.get(PKKEY), name: ls.get(NAMEKEY) || '' }; locked = true; screenLock(0); return; }
      screenLogin(e.message); return;
    }
    if (st.verified) { await loadMember(); finish(); return; }
    if (st.hasPasskeys) { screenNeedPasskey(ls.get(PKKEY) === member.id); return; }
    await screenEnroll();
  }
  function finish() {
    locked = false; touch(); hide();
    if (resolveReady) { const r = resolveReady; resolveReady = null; r(member); } else onUnlock(member);
  }
  async function logout() {
    try { await api('passkey', { action: 'logout' }); } catch (e) {}
    try { await sb.auth.signOut(); } catch (e) {}
    ls.del(PKKEY); ls.del(NAMEKEY); D.clearLocal && D.clearLocal(); member = null; session = null; locked = false;
    location.hash = '#entrar'; location.reload();
  }


  /* ---------- demo (sin servidor): el mismo recorrido de ingreso, simulado ---------- */
  const DEMO = { otp: '12345678', act: 'K7MN4PQ2' }, DIN = 'pec.demo.in', DPK = 'pec.demo.pk';
  const ss = { get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }, del(k) { try { sessionStorage.removeItem(k); } catch (e) {} } };
  const demoNote = t => `<p class="gate-demo"><strong>Demo.</strong> ${t}</p>`;
  let demoTries = 5;
  const fakeBio = btn => new Promise(r => { busy(btn, true, 'Esperando la huella…'); setTimeout(r, 900); });
  function demoLogin() {
    const pk = ls.get(DPK);
    show(`<h1>Ingresar</h1>
      ${pk ? `<button class="btn red big primary" data-g="d-pk">Entrar con huella o rostro</button>
        <p class="gate-or">¿Primera vez o teléfono nuevo? Entrá con tu email</p>` : '<p>Te mandamos un código a tu email.</p>'}
      <form class="form" data-g="d-email"><label for="g-email">Email registrado en el PEC</label>
        <input id="g-email" type="email" autocomplete="email" required value="${esc(ls.get('pec.email') || '')}">
        <button class="btn ${pk ? 'line' : 'red'} big" type="submit">Mandarme el código</button></form>
      <p class="gate-msg" aria-live="polite"></p>
      ${demoNote('No se envía ningún email ni se lee tu huella: es el mismo recorrido del PEC real, simulado. Cualquier email sirve.')}
      <p class="small gate-foot"><a href="#inicio">Volver al sitio</a></p>`);
  }
  function demoCode() {
    show(`<h1>Revisá tu email</h1><p>Mandamos un código a <strong>${esc(email)}</strong>. Vence en 10 minutos.</p>
      <form class="form" data-g="d-code"><label for="g-code">Código del email</label>
        <input id="g-code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,10}" maxlength="10" required class="code">
        <button class="btn red big" type="submit">Continuar</button></form>
      <p class="gate-msg" aria-live="polite"></p>
      ${demoNote('El código es <span class="nowrap">12345678</span>.')}
      <p class="small gate-foot"><button class="lnk" data-g="d-back">Usar otro email</button></p>`);
  }
  function demoActivate() {
    show(`<h1>Activá tu acceso</h1>
      <p>Vas a registrar la huella o el rostro de este teléfono. Desde ahí entrás al PEC con la huella, sin contraseña, y nadie más puede abrirlo aunque tenga tu email.</p>
      <form class="form" data-g="d-act"><label for="g-act">Código de activación <span class="mute">(te lo da un administrador)</span></label>
        <input id="g-act" class="code act" required autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="11" placeholder="XXXX-XXXX">
        <button class="btn red big" type="submit">Registrar huella / rostro</button></form>
      <p class="gate-msg" aria-live="polite"></p>
      ${demoNote('El código de activación es <span class="nowrap">K7MN-4PQ2</span>. En el PEC real lo entrega un administrador en persona o por llamada; sirve una vez y se bloquea con 5 intentos fallidos.')}
      <p class="small gate-foot"><button class="lnk" data-g="d-back">Salir</button></p>`);
  }
  function demoNeedPasskey() {
    show(`<h1>Tu cuenta ya tiene huella</h1>
      <p>Con el código por email solo no alcanza: entrá con la huella o el rostro del teléfono que registraste.</p>
      <button class="btn red big primary" data-g="d-pk">Entrar con huella o rostro</button>
      <p class="small mute">${LOST}</p>
      ${demoNote('Así se ve cuando alguien entra con el email de otra persona: sin su huella no ve nada. <button class="lnk" data-g="d-forget">Borrar la huella simulada</button> para empezar de cero.')}
      <p class="small gate-foot"><button class="lnk" data-g="d-back">Salir</button></p>`);
  }
  function demoDone() { ss.set(DIN, '1'); hide(); const r = resolveReady; resolveReady = null; if (r) r(null); }
  function demoClick(g, b) {
    if (g === 'd-pk') fakeBio(b).then(demoDone);
    else if (g === 'd-back') demoLogin();
    else if (g === 'd-forget') { ls.del(DPK); demoTries = 5; demoLogin(); }
  }
  function demoSubmit(f) {
    const g = f.dataset.g, btn = f.querySelector('button');
    if (g === 'd-email') { email = f.querySelector('#g-email').value.trim().toLowerCase(); ls.set('pec.email', email); demoCode(); }
    else if (g === 'd-code') {
      if (f.querySelector('#g-code').value.trim() !== DEMO.otp) { msg('Código incorrecto o vencido.', true); return; }
      ls.get(DPK) ? demoNeedPasskey() : demoActivate();
    } else if (g === 'd-act') {
      if (demoTries <= 0) { msg('El código se bloqueó por demasiados intentos. En el PEC real pedís uno nuevo a un administrador (en la demo: recargá la página).', true); return; }
      const i = f.querySelector('#g-act');
      if (i.value.toUpperCase().replace(/[^A-Z0-9]/g, '') !== DEMO.act) {
        demoTries--; i.setAttribute('aria-invalid', 'true'); i.select();
        msg(demoTries > 0 ? `Código de activación incorrecto. Te quedan ${demoTries} intento${demoTries === 1 ? '' : 's'}.` : 'Código incorrecto. Se bloqueó: pedí uno nuevo a un administrador.', true); return;
      }
      fakeBio(btn).then(() => { ls.set(DPK, '1'); demoDone(); });
    }
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-g]'); if (!b || !gate || !gate.contains(b)) return;
    const g = b.dataset.g;
    if (g.startsWith('d-')) { demoClick(g, b); return; }
    if (g === 'pk-login' || g === 'pk-unlock') passkeyLogin(b);
    else if (g === 'pk-register') passkeyRegister(b);
    else if (g === 'skip') finish();
    else if (g === 'back') screenLogin();
    else if (g === 'resend') sendCode(b);
    else if (g === 'logout') logout();
  });
  async function sendCode(btn) {
    busy(btn, true, 'Enviando…');
    const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
    busy(btn, false);
    if (error) { msg(/signups not allowed|not found|Otp/i.test(error.message) ? 'Ese email no está registrado en el PEC.' : /rate|seconds/i.test(error.message) ? 'Esperá un minuto antes de pedir otro código.' : error.message, true); return false; }
    return true;
  }
  document.addEventListener('submit', async e => {
    const f = e.target; if (!gate || !gate.contains(f)) return; e.preventDefault(); e.stopImmediatePropagation();
    if ((f.dataset.g || '').startsWith('d-')) { demoSubmit(f); return; }
    if (f.dataset.g === 'otp-send') {
      email = f.querySelector('#g-email').value.trim().toLowerCase(); ls.set('pec.email', email);
      if (await sendCode(f.querySelector('button'))) screenCode();
    }
    if (f.dataset.g === 'otp-verify') {
      const btn = f.querySelector('button'); busy(btn, true, 'Verificando…');
      const { data, error } = await sb.auth.verifyOtp({ email, token: f.querySelector('#g-code').value.trim(), type: 'email' });
      busy(btn, false);
      if (error) { msg('Código incorrecto o vencido.', true); return; }
      session = data.session; await after();
    }
    if (f.dataset.g === 'enroll') passkeyRegister(f.querySelector('button'), f.querySelector('#g-act').value);
  }, true);

  /* El servidor puede retirar el acceso (baja, acceso restablecido, 30 días): se revisa al volver a la app. */
  let lastCheck = Date.now();
  async function recheck() {
    if (!member || locked || resolveReady || !navigator.onLine || Date.now() - lastCheck < 120000) return;
    lastCheck = Date.now();
    try { await status(); if (!st.verified) { locked = true; screenNeedPasskey(true); if (window.PECApp) window.PECApp.locked(); } }
    catch (e) { if (e.status === 403 && e.code !== 'unverified') logout(); else if (e.status === 401) screenLogin('Tu sesión venció. Volvé a entrar.'); }
  }

  /* ---------- bloqueo por inactividad ---------- */
  function lock() {
    if (!member || locked || !hasPkHere()) return;
    locked = true; screenLock(0);
    if (window.PECApp) window.PECApp.locked();
  }
  ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => { if (!locked) touch(); }, { passive: true }));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && idleTooLong()) lock(); else if (document.visibilityState === 'visible') recheck(); else if (!locked) touch(); });
  setInterval(() => { if (document.visibilityState === 'visible' && idleTooLong()) lock(); }, 20000);
  setInterval(recheck, 600000);

  /* ---------- push ---------- */
  async function pushState() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported';
    if (Notification.permission === 'denied') return 'denied';
    try { const r = await navigator.serviceWorker.ready; return (await r.pushManager.getSubscription()) && Notification.permission === 'granted' ? 'on' : 'off'; } catch (e) { return 'off'; }
  }
  const b64 = s => { const p = '='.repeat((4 - s.length % 4) % 4), raw = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...raw].map(c => c.charCodeAt(0))); };
  async function enablePush() {
    if (await Notification.requestPermission() !== 'granted') throw new Error('Sin permiso para notificaciones. Activalo en los ajustes del navegador.');
    const reg = await navigator.serviceWorker.ready, { publicKey } = await (await fetch(API + 'push-subscribe')).json();
    if (!publicKey) throw new Error('Las alertas push todavía no están configuradas en el servidor.');
    const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(publicKey) });
    await api('push-subscribe', { subscription: sub.toJSON() });
    return 'on';
  }
  async function refreshPush() { try { if (await pushState() === 'on') { const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription(); await api('push-subscribe', { subscription: sub.toJSON() }); } } catch (e) {} }

  return {
    get enabled() { return !!sb; },
    get member() { return member; },
    get locked() { return locked; },
    /* Resuelve con el miembro cuando la persona entró (y desbloqueó). */
    ready(unlockCb) {
      onUnlock = unlockCb || onUnlock;
      return new Promise(async res => {
        resolveReady = res;
        const { data } = await sb.auth.getSession(); session = data.session;
        if (!session) { screenLogin(); return; }
        // Con huella en este teléfono: abre bloqueada y se desbloquea con la huella (también sin señal).
        if (ls.get(PKKEY) && CFG.lockMinutes !== 0) {
          member = { id: ls.get(PKKEY), name: ls.get(NAMEKEY) || '' };
          if (session.user && navigator.onLine) status().catch(() => {});   // completa el nombre en segundo plano
          locked = true; screenLock(0); return;
        }
        await after();
      });
    },
    /* Demo sin servidor: pide el ingreso simulado una vez por pestaña. */
    demoReady() { return ss.get(DIN) ? Promise.resolve(null) : new Promise(res => { resolveReady = res; demoLogin(); }); },
    demoLogout() { ss.del(DIN); location.hash = '#entrar'; location.reload(); },
    alarm(n) { if (locked) screenLock(n); },
    /* El sitio público no pide login: al ir al sitio se oculta la pantalla de acceso y al volver a la app reaparece. */
    toSite() { if (gate) gate.hidden = true; document.documentElement.classList.remove('gated'); },
    toApp() { if (gate && gate.innerHTML && (resolveReady || locked)) { gate.hidden = false; document.documentElement.classList.add('gated'); } },
    lock, logout, api, enablePush, pushState, refreshPush, platformAuth,
    devices: () => api('passkey', { action: 'list' }).then(d => d.devices),
    removeDevice: id => api('passkey', { action: 'remove', id }).then(() => { if (ls.get(PKKEY)) ls.del(PKKEY); }),
    addDevice: async () => { const o = await api('passkey', { action: 'reg-options' }); const response = await WA.startRegistration({ optionsJSON: o.options }); await api('passkey', { action: 'reg-verify', challengeId: o.challengeId, response, device: deviceName() }); ls.set(PKKEY, member.id); }
  };
})();
