/* PEC · configuración pública del frontend.
   Vacío = modo demo (los datos quedan en este navegador, con el simulacro de ejemplo).
   En Netlify este archivo se genera solo al deployar con las variables SUPABASE_URL y
   SUPABASE_ANON_KEY (ver tools/make-config.js). La anon key es pública por diseño: la seguridad
   está en las políticas RLS de la base. NUNCA pongas acá la service_role key. */
window.PEC_CONFIG = {
  supabaseUrl: '',
  supabaseAnonKey: '',
  requireBiometric: true,   // después del primer ingreso por email, cada persona registra su huella / rostro
  lockMinutes: 15           // la app se bloquea tras este tiempo sin uso (0 = nunca)
};
