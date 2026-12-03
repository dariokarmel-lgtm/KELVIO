/* Genera config.js en el deploy de Netlify a partir de las variables de entorno públicas. */
const fs = require('fs'), path = require('path');
const url = process.env.SUPABASE_URL || '', anon = process.env.SUPABASE_ANON_KEY || '';
if (!url || !anon) { console.log('make-config: sin SUPABASE_URL / SUPABASE_ANON_KEY → modo demo'); process.exit(0); }
const cfg = { supabaseUrl: url, supabaseAnonKey: anon, requireBiometric: process.env.REQUIRE_BIOMETRIC !== '0', lockMinutes: +(process.env.LOCK_MINUTES || 15) };
fs.writeFileSync(path.join(__dirname, '..', 'config.js'), `/* Generado en el deploy por tools/make-config.js. */\nwindow.PEC_CONFIG = ${JSON.stringify(cfg, null, 2)};\n`);
console.log('make-config: modo nube →', url);
