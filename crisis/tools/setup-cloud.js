/* PEC · puesta en marcha automática en la nube (Supabase + Netlify), de punta a punta.
   Uso:
     SUPABASE_ACCESS_TOKEN=sbp_...  NETLIFY_AUTH_TOKEN=nfp_...  ADMIN_EMAIL=director@...  ADMIN_NAME="Nombre"  ADMIN_PHONE="+595 981 ..."  \
       node tools/setup-cloud.js
   Opcionales: SUPABASE_ORG (si tenés más de una organización), SUPABASE_REF (usar un proyecto ya creado),
   NETLIFY_SITE (nombre del sitio, por defecto "pec-cjp"), REGION (por defecto sa-east-1, São Paulo: el más cercano a Paraguay).
   Hace:
     1. Crea el proyecto de Supabase "PEC" (o usa SUPABASE_REF) y espera a que esté listo.
     2. Carga schema.sql + seed.sql (tablas, roles, RLS, tiempo real, áreas y checklists).
     3. Configura el login: sin registro abierto, email con código de 8 dígitos, URL del sitio.
     4. Crea al primer administrador (Director del PEC, Mesa Directiva) y muestra SU CÓDIGO DE ACTIVACIÓN:
        con él registra su huella la primera vez (sin ese código, el email solo no alcanza para entrar).
     5. Crea el sitio en Netlify, genera las claves de notificaciones push (VAPID) y el secreto de los
        links de confirmación, y carga todas las variables de entorno.
     6. Publica el sitio con sus funciones.
   El estado queda en .pec-setup.json (NO se sube al repositorio: tiene claves). Se puede volver a correr. */
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), STATE = path.join(ROOT, '.pec-setup.json');
const env = process.env, st = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {};
const save = () => fs.writeFileSync(STATE, JSON.stringify(st, null, 2), { mode: 0o600 });
const log = (...a) => console.log('·', ...a);
const wait = ms => new Promise(r => setTimeout(r, ms));

async function http(base, token, method, p, body, okEmpty) {
  const r = await fetch(base + p, { method, headers: Object.assign({ Authorization: 'Bearer ' + token }, body !== undefined ? { 'Content-Type': 'application/json' } : {}), body: body !== undefined ? JSON.stringify(body) : undefined });
  const t = await r.text(); let d = null; try { d = t ? JSON.parse(t) : null; } catch (e) { d = t; }
  if (!r.ok && !(okEmpty && r.status === 404)) throw new Error(`${method} ${p} → ${r.status} ${typeof d === 'string' ? d : JSON.stringify(d)}`.slice(0, 600));
  return d;
}
const SB = (m, p, b) => http('https://api.supabase.com/v1', env.SUPABASE_ACCESS_TOKEN, m, p, b);
const NL = (m, p, b, e) => http('https://api.netlify.com/api/v1', env.NETLIFY_AUTH_TOKEN, m, p, b, e);

async function supabase() {
  if (!st.ref) {
    if (env.SUPABASE_REF) st.ref = env.SUPABASE_REF;
    else {
      const orgs = await SB('GET', '/organizations');
      const org = env.SUPABASE_ORG ? orgs.find(o => o.id === env.SUPABASE_ORG || o.name === env.SUPABASE_ORG) : orgs[0];
      if (!org) throw new Error('No encontré una organización de Supabase');
      if (orgs.length > 1 && !env.SUPABASE_ORG) log('Varias organizaciones; uso', org.name, '(cambiala con SUPABASE_ORG)');
      st.dbPass = st.dbPass || crypto.randomBytes(18).toString('base64url');
      const p = await SB('POST', '/projects', { name: 'PEC', organization_id: org.id, db_pass: st.dbPass, region: env.REGION || 'sa-east-1' });
      st.ref = p.id; log('Proyecto Supabase creado:', st.ref);
    }
    save();
  }
  st.supabaseUrl = `https://${st.ref}.supabase.co`;
  for (let i = 0; ; i++) {
    const p = await SB('GET', `/projects/${st.ref}`);
    if (p.status === 'ACTIVE_HEALTHY') break;
    if (i > 60) throw new Error('El proyecto no terminó de arrancar: ' + p.status);
    if (i === 0) log('Esperando a que el proyecto esté listo (2-3 minutos)…');
    await wait(10000);
  }
  const keys = await SB('GET', `/projects/${st.ref}/api-keys?reveal=true`);
  const k = n => (keys.find(x => x.name === n) || {}).api_key;
  st.anon = k('anon'); st.service = k('service_role'); save();
  if (!st.anon || !st.service) throw new Error('No pude leer las claves del proyecto');
  const sql = f => fs.readFileSync(path.join(ROOT, 'supabase', f), 'utf8');
  await SB('POST', `/projects/${st.ref}/database/query`, { query: sql('schema.sql') }); log('Esquema, roles y RLS cargados');
  await SB('POST', `/projects/${st.ref}/database/query`, { query: sql('seed.sql') }); log('Áreas y checklists cargados');
}

async function authConfig() {
  await SB('PATCH', `/projects/${st.ref}/config/auth`, {
    site_url: st.siteUrl, uri_allow_list: st.siteUrl + '/**', disable_signup: true, external_email_enabled: true, mailer_otp_exp: 600, mailer_otp_length: 8,
    mailer_subjects_magic_link: 'Tu código para entrar al PEC',
    mailer_templates_magic_link_content: '<h2>PEC · Comunidad Judía del Paraguay</h2><p>Tu código para entrar al PEC es:</p><p style="font-size:32px;font-weight:700;letter-spacing:6px">{{ .Token }}</p><p>Vence en 10 minutos. Si no lo pediste, ignorá este mensaje.</p>'
  });
  log('Login configurado: sin registro abierto, código de 8 dígitos por email (vence en 10 minutos)');
}

async function admin() {
  if (!env.ADMIN_EMAIL) { log('Sin ADMIN_EMAIL: salteo el primer administrador'); return; }
  const base = st.supabaseUrl + '/auth/v1/admin/users', h = { apikey: st.service, Authorization: 'Bearer ' + st.service, 'Content-Type': 'application/json' };
  const r = await fetch(base, { method: 'POST', headers: h, body: JSON.stringify({ email: env.ADMIN_EMAIL, email_confirm: true }) });
  if (!r.ok && r.status !== 422) throw new Error('No pude crear el usuario administrador: ' + await r.text());
  const q = `select pec_bootstrap_admin('${env.ADMIN_EMAIL.replace(/'/g, "''")}', '${(env.ADMIN_NAME || 'Director del PEC').replace(/'/g, "''")}', '${(env.ADMIN_PHONE || '').replace(/'/g, "''")}') as r`;
  const res = await SB('POST', `/projects/${st.ref}/database/query`, { query: q });
  const out = (res && res[0] && res[0].r) || '';
  log('Primer administrador listo.');
  console.log('\n  ==> ' + out + '\n      Anotalo: se pide UNA vez, al registrar la huella. Vence en 7 días. No se guarda en ningún archivo.\n');
}

async function netlify() {
  if (!st.siteId) {
    const name = env.NETLIFY_SITE || 'pec-cjp';
    let s = null; try { s = await NL('POST', '/sites', { name }); } catch (e) { s = await NL('POST', '/sites', { name: name + '-' + crypto.randomBytes(2).toString('hex') }); }
    st.siteId = s.id; st.accountSlug = s.account_id || s.account_slug; st.siteUrl = s.ssl_url || s.url; save(); log('Sitio Netlify creado:', st.siteUrl);
  } else {
    const s = await NL('GET', `/sites/${st.siteId}`); st.siteUrl = s.ssl_url || s.url; st.accountSlug = s.account_id || s.account_slug;
  }
}
async function netlifyEnv() {
  if (!st.vapid) { const wp = require('web-push'); st.vapid = wp.generateVAPIDKeys(); }
  st.ackSecret = st.ackSecret || crypto.randomBytes(32).toString('hex'); save();
  const vars = {
    SUPABASE_URL: st.supabaseUrl, SUPABASE_ANON_KEY: st.anon, SUPABASE_SERVICE_ROLE_KEY: st.service, SITE_URL: st.siteUrl, ACK_SECRET: st.ackSecret,
    VAPID_PUBLIC_KEY: st.vapid.publicKey, VAPID_PRIVATE_KEY: st.vapid.privateKey, VAPID_SUBJECT: 'mailto:' + (env.VAPID_EMAIL || env.ADMIN_EMAIL || 'pec@example.org'),
    DEFAULT_COUNTRY_CODE: '595'
  };
  ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_SMS_FROM', 'TWILIO_MESSAGING_SERVICE_SID', 'TWILIO_WHATSAPP_FROM', 'TWILIO_VOICE_FROM', 'ALERT_WHATSAPP', 'ALERT_VOICE'].forEach(k => { if (env[k]) vars[k] = env[k]; });
  const secret = /SERVICE_ROLE|SECRET|PRIVATE|AUTH_TOKEN/;
  const q = `/accounts/${st.accountSlug}/env`, existing = await NL('GET', `${q}?site_id=${st.siteId}`).catch(() => []);
  for (const [key, value] of Object.entries(vars)) {
    if ((existing || []).some(e => e.key === key)) await NL('DELETE', `${q}/${key}?site_id=${st.siteId}`, undefined, true);
    await NL('POST', `${q}?site_id=${st.siteId}`, [{ key, is_secret: secret.test(key), scopes: ['builds', 'functions', 'runtime'], values: [{ value, context: 'all' }] }]);
  }
  log('Variables de entorno cargadas en Netlify:', Object.keys(vars).join(', '));
}
function deploy() {
  // config.js con los valores públicos; se restaura el del repositorio al terminar.
  const cfgPath = path.join(ROOT, 'config.js'), orig = fs.readFileSync(cfgPath, 'utf8');
  fs.writeFileSync(cfgPath, `window.PEC_CONFIG = ${JSON.stringify({ supabaseUrl: st.supabaseUrl, supabaseAnonKey: st.anon, lockMinutes: 15 }, null, 2)};\n`);
  try {
    execSync(`npx --yes netlify-cli@17.38.1 deploy --prod --dir . --functions netlify/functions --site ${st.siteId} --message "PEC setup"`, { cwd: ROOT, stdio: 'inherit', env: Object.assign({}, env, { NETLIFY_AUTH_TOKEN: env.NETLIFY_AUTH_TOKEN }) });
  } finally { fs.writeFileSync(cfgPath, orig); }
  log('Publicado en', st.siteUrl);
}

(async () => {
  for (const k of ['SUPABASE_ACCESS_TOKEN', 'NETLIFY_AUTH_TOKEN']) if (!env[k]) throw new Error('Falta ' + k);
  const only = (env.ONLY || 'all').split(',');
  const run = s => only.includes('all') || only.includes(s);
  if (run('netlify')) await netlify();
  if (run('supabase')) await supabase();
  if (run('auth')) await authConfig();
  if (run('admin')) await admin();
  if (run('env')) await netlifyEnv();
  if (run('deploy')) deploy();
  console.log(`\nListo. Abrí ${st.siteUrl}/#entrar en el teléfono.\nFalta (opcional): Twilio para SMS. Ver README.`);
})().catch(e => { console.error('\nERROR:', e.message); process.exit(1); });
