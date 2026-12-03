/* PEC · acceso seguro (solo en modo nube).
   1. Primer ingreso: código de 6 dígitos por email (solo para emails cargados en el padrón).
   2. Después cada persona registra su huella / rostro en el teléfono (passkey WebAuthn).
      Desde ahí entra con la huella, sin contraseña.
   3. La app se bloquea al abrirla y tras unos minutos sin uso: se desbloquea con la huella.
      Si llega una alerta con la app bloqueada, suena igual y pide desbloquear para responder. */
window.PECAuth = (() => {
  const CFG = window.PEC_CONFIG || {}, D = window.PECData, sb = D && D.sb;
  const API = '/.netlify/functions/';
  const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const WA = window.SimpleWebAuthnBrowser;
  const PKKEY = 'pec.pk', ACTKEY = 'pec.active';
  let session = null, member = null, locked = false, gate = null, resolveReady = null, onUnlock = () => {}, email = '';

  /* ---------- helpers ---------- */
  async function api(name, body, method) {
    const { data } = await sb.auth.getSession();
    const r = await fetch(API + name, { method: method || 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, data.session ? { Authorization: 'Bearer ' + data.session.access_token } : {}), body: body ? JSON.stringify(body) : undefined });
    let d = {}; try { d = await r.json(); } catch (e) {}
    if (!r.ok) throw new Error(d.error || `Error ${r.status}`);
    return d;
  }
  let pkAvail = null;
  async function platformAuth() {
    if (pkAvail !== null) return pkAvail;
    try { pkAvail = !!(WA && window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch (e) { pkAvail = false; }
    return pkAvail;
  }
  const deviceName = () => { const u = navigator.userAgent; return /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows' : 'Este dispositivo'; };
  const touch = () => ls.set(ACTKEY, String(Date.now()));
  const idleTooLong = () => CFG.lockMinutes > 0 && Date.now() - (+ls.get(ACTKEY) || 0) > CFG.lockMinutes * 60000;
  const hasPkHere = () => member && ls.get(PKKEY) === member.id;

  async function loadMember() {
    const { data } = await sb.from('members').select('*').eq('user_id', session.user.id).eq('active', true).maybeSingle();
    member = data || null; return member;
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
  const busy = (b, on, label) => { if (!b) return; b.disabled = on; if (label) { b.dataset.l = b.dataset.l || b.textContent; b.textContent = on ? label : b.dataset.l; } };

  async function screenLogin(note) {
    const pk = await platformAuth();
    show(`<h1>Ingresar</h1>
      ${note ? `<p class="gate-note">${esc(note)}</p>` : ''}
      ${pk ? `<button class="btn red big primary" data-g="pk-login">Entrar con huella o rostro</button>
        <p class="gate-or">o con un código por email</p>` : '<p>Te mandamos un código de 6 dígitos a tu email.</p>'}
      <form class="form" data-g="otp-send"><label for="g-email">Email registrado en el PEC</label>
        <input id="g-email" type="email" autocomplete="email" required value="${esc(email || ls.get('pec.email') || '')}">
        <button class="btn ${pk ? 'line' : 'red'} big" type="submit">Mandarme el código</button></form>
      <p class="gate-msg" aria-live="polite"></p>
      <p class="small gate-foot"><a href="#inicio">Volver al sitio</a></p>`);
  }
  function screenCode() {
    show(`<h1>Revisá tu email</h1><p>Mandamos un código de 6 dígitos a <strong>${esc(email)}</strong>. Vence en unos minutos.</p>
      <form class="form" data-g="otp-verify"><label for="g-code">Código</label>
        <input id="g-code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,10}" maxlength="10" required class="code">
        <button class="btn red big" type="submit">Entrar</button></form>
      <p class="gate-msg" aria-live="polite"></p>
      <p class="small gate-foot"><button class="lnk" data-g="back">Usar otro email</button> · <button class="lnk" data-g="resend">Reenviar código</button></p>`);
  }
  async function screenEnroll() {
    const pk = await platformAuth();
    if (!pk) {
      show(`<h1>Hola, ${esc(member.name.split(' ')[0])}</h1><p>Este dispositivo no tiene huella ni reconocimiento facial disponible para el PEC. Vas a entrar con el código por email cada vez.</p>
        <p class="small mute">Para entrar con huella, usá un teléfono con bloqueo por huella o rostro activado.</p>
        <button class="btn red big primary" data-g="skip">Continuar</button>`);
      return;
    }
    show(`<h1>Registrá tu huella</h1><p>${esc(member.name.split(' ')[0])}, desde ahora vas a entrar al PEC con la huella o el rostro de este teléfono, sin contraseña. Si alguien toma tu teléfono desbloqueado, no puede abrir el PEC.</p>
      <button class="btn red big primary" data-g="pk-register">Registrar huella / rostro</button>
      <p class="gate-msg" aria-live="polite"></p>
      ${CFG.requireBiometric ? '' : '<p class="small gate-foot"><button class="lnk" data-g="skip">Ahora no</button></p>'}`);
  }
  function screenLock(alarm) {
    show(`<h1>PEC bloqueado</h1>
      ${alarm ? `<p class="gate-alarm" role="alert">Tenés ${alarm} alerta${alarm > 1 ? 's' : ''} sin responder. Desbloqueá para verla${alarm > 1 ? 's' : ''} y responder.</p>` : `<p>${esc(member ? member.name : '')}</p>`}
      <button class="btn red big primary" data-g="pk-unlock">Desbloquear con huella o rostro</button>
      <p class="gate-msg" aria-live="polite"></p>
      <p class="small gate-foot"><button class="lnk" data-g="logout">Entrar con otra cuenta o con código</button></p>`);
  }
  function screenNotMember() {
    show(`<h1>Sin acceso</h1><p>La cuenta <strong>${esc(session.user.email)}</strong> no está activa en el padrón del PEC. Pedile a un administrador que te dé de alta.</p>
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
    if (locked && member && !navigator.onLine) { try { await offlineUnlock(); } catch (e) { busy(btn, false); msg(e.name === 'NotAllowedError' ? 'Se canceló o no se reconoció la huella.' : e.message, true); } return; }
    try {
      const o = await api('passkey', { action: 'login-options' });
      const response = await WA.startAuthentication({ optionsJSON: o.options });
      const r = await api('passkey', { action: 'login-verify', challengeId: o.challengeId, response });
      let v = await sb.auth.verifyOtp({ token_hash: r.tokenHash, type: 'magiclink' });
      if (v.error) v = await sb.auth.verifyOtp({ token_hash: r.tokenHash, type: 'email' });
      if (v.error) throw v.error;
      session = v.data.session; ls.set(PKKEY, r.member);
      if (member && member.id && member.id !== r.member) { location.reload(); return; }   // otra persona en este dispositivo
      await after();
    } catch (e) {
      busy(btn, false);
      msg(e && e.name === 'NotAllowedError' ? 'Se canceló o no se reconoció la huella. Probá de nuevo.' : (e.message || 'No se pudo entrar.'), true);
    }
  }
  async function passkeyRegister(btn) {
    busy(btn, true, 'Esperando la huella…'); msg('');
    try {
      const o = await api('passkey', { action: 'reg-options' });
      const response = await WA.startRegistration({ optionsJSON: o.options });
      await api('passkey', { action: 'reg-verify', challengeId: o.challengeId, response, device: deviceName() });
      ls.set(PKKEY, member.id); finish();
    } catch (e) {
      busy(btn, false);
      msg(e && e.name === 'InvalidStateError' ? 'Este teléfono ya estaba registrado.' : e && e.name === 'NotAllowedError' ? 'Se canceló. Tocá de nuevo para registrar.' : (e.message || 'No se pudo registrar.'), true);
      if (e && e.name === 'InvalidStateError') { ls.set(PKKEY, member.id); setTimeout(finish, 900); }
    }
  }
  async function after() {
    if (!(await loadMember())) { screenNotMember(); return; }
    if (hasPkHere()) { finish(); return; }
    let devs = []; try { devs = (await api('passkey', { action: 'list' })).devices; } catch (e) {}
    if (CFG.requireBiometric !== false || !devs.length) await screenEnroll(); else finish();
  }
  function finish() {
    locked = false; touch(); hide();
    if (resolveReady) { const r = resolveReady; resolveReady = null; r(member); } else onUnlock(member);
  }
  async function logout() {
    try { await sb.auth.signOut(); } catch (e) {}
    ls.del(PKKEY); D.clearLocal && D.clearLocal(); member = null; session = null; locked = false;
    location.hash = '#entrar'; location.reload();
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-g]'); if (!b || !gate || !gate.contains(b)) return;
    const g = b.dataset.g;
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
    if (error) { msg(/signups not allowed|not found|Otp/i.test(error.message) ? 'Ese email no está registrado en el PEC.' : error.message, true); return false; }
    return true;
  }
  document.addEventListener('submit', async e => {
    const f = e.target; if (!gate || !gate.contains(f)) return; e.preventDefault(); e.stopImmediatePropagation();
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
  }, true);

  /* ---------- bloqueo por inactividad ---------- */
  function lock() {
    if (!member || locked || !hasPkHere()) return;
    locked = true; screenLock(0);
    if (window.PECApp) window.PECApp.locked();
  }
  ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => { if (!locked) touch(); }, { passive: true }));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && idleTooLong()) lock(); else if (document.visibilityState === 'hidden' && !locked) touch(); });
  setInterval(() => { if (document.visibilityState === 'visible' && idleTooLong()) lock(); }, 20000);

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
        if (!session) { await screenLogin(); return; }
        if (!(await loadMember().catch(() => null))) {
          if (!navigator.onLine && ls.get(PKKEY)) { member = { id: ls.get(PKKEY), name: '' }; }   // sin señal: confiar en la sesión guardada
          else { screenNotMember(); return; }
        }
        if (hasPkHere() && CFG.lockMinutes !== 0) { locked = true; screenLock(0); return; }
        await after();
      });
    },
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
