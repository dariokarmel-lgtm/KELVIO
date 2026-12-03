# PEC · Plan de Emergencia Comunitario

Comunidad Judía del Paraguay · קהילה יהודית בפרגוואי

App + sitio web del PEC con tres funciones:
- **Canal de alerta.** Activa a todo el PEC o a un grupo y muestra en minutos quién está en camino y quién no.
- **Canal de comunicación** entre la sala de crisis y los equipos en el campo. No depende de WhatsApp.
- **Gestión de la crisis.** El Control Room prioriza la información, cada área tiene su checklist y la Mesa Directiva registra sus decisiones.

Funciona de dos maneras:

| | Modo demo | Modo nube (uso real) |
|---|---|---|
| Datos | En este navegador, con un simulacro de ejemplo | Supabase (Postgres) compartido, en tiempo real |
| Acceso | Elegís quién sos de una lista | Código por email la primera vez, después **huella / rostro** |
| Alertas | Suenan en las pestañas abiertas | App abierta + **notificación push** + **SMS** + WhatsApp y llamada opcionales |
| Se activa | `config.js` vacío | Variables `SUPABASE_URL` y `SUPABASE_ANON_KEY` en Netlify |

No hay build del frontend: es HTML, CSS y JS. Las Netlify Functions hacen la parte que necesita
secretos: SMS, push, passkeys y alta de cuentas.

## Roles

- **Director del PEC.** Conduce la respuesta y preside la Mesa Directiva.
- **Mesa Directiva.** La integran el Director del PEC, el presidente de la comunidad, el director ejecutivo, el asesor jurídico y Seguridad.
  - Es la única que registra **decisiones**.
  - Tiene un **canal privado** que el resto no ve.
  - Puede alertar a cualquiera.
- **Control Room.** Recibe, verifica y prioriza la información. Activa y cierra la crisis, alerta a cualquiera y corrige el estado de otros.
- **Integrantes.**
  - Actualizan su estado y ubicación, responden alertas, mandan reportes y marcan checklists.
  - Pueden alertar solo a la sala o a su propia área, por ejemplo con el botón "Necesito apoyo".
- **Administrador.** Da de alta y de baja a las personas y asigna cargos, Mesa Directiva y administradores. Lo hace desde Equipos → ficha de la persona.

Estas reglas las hace cumplir la base de datos (políticas RLS), no solo la pantalla. Se probaron
con 24 casos en Postgres. Por ejemplo, alguien del campo no puede:
- registrar decisiones,
- leer el canal de la Mesa,
- darse permisos,
- escribir a nombre de otro.

## Pantallas

| Pantalla | Para qué |
|---|---|
| Mi puesto | El teléfono en el campo. Incluye:<ul><li>botón **Necesito apoyo**</li><li>mi estado y ubicación (GPS)</li><li>reporte rápido al Control Room</li><li>alertas, tareas de mi área y últimos mensajes</li></ul> |
| Tablero | Nivel y reloj de la crisis, entradas críticas, gente en posición, pedidos de apoyo, avance por área, última alerta con sus respuestas, lo que espera decisión de la Mesa. |
| Alertas | Envía alertas de activación, urgentes o informativas, con pantalla roja, sonido y vibración. Muestra quién respondió y permite volver a alertar solo a los que faltan. |
| Mensajes | Canales General, Mesa Directiva (privado), Sala, Campo y uno por área. Cualquier mensaje pasa al Control Room con un toque. La coordinación puede mandarlo también por SMS. |
| Equipos | La Mesa Directiva arriba y debajo Sala y Campo: estado, ubicación y si respondió la última alerta. Alta de personas (administradores). |
| Control Room | Cola por prioridad (P1–P4) con plazo de triage, verificación, asignación a áreas y **Parte de situación**. |
| Áreas | Misión, responsable, checklist por fase (activación / respuesta / cierre), tareas y responsabilidades. |
| Decisiones | Lo que espera a la Mesa Directiva y el registro de decisiones con fundamento. Cada área afectada recibe una tarea. |
| Bitácora | Todo lo que pasó, con hora y autor. Se exporta como texto. |
| Gestión | Activar o cerrar la crisis (coordinación), mi cuenta, huella, notificaciones y exportar. |

## Canales de comunicación si se cae WhatsApp

1. **Chat interno de la app** (Mensajes). Va por Supabase, no por WhatsApp, y funciona en cualquier navegador.
   - Sin señal, los mensajes y estados quedan en el teléfono y se envían solos al volver la conexión.
2. **Puente SMS.** Funciona con cualquier celular y solo señal básica, sin datos.
   - Responder **1–4** a un SMS de alerta confirma: 1 Recibido, 2 En camino, 3 En posición, 4 No disponible.
   - Escribir **AYUDA** (y dónde estás) crea un pedido de apoyo P1 y alerta a la sala.
   - Cualquier otro texto entra al canal Sala o Campo como mensaje "Por SMS".
   - La sala puede mandar un mensaje de chat también por SMS a todo un canal.
3. **Llamada automática.** Si alguien no confirma una alerta urgente en 5 minutos, recibe un SMS de nuevo. Con `ALERT_VOICE=1` también recibe una llamada que lee la alerta y acepta 1–4 en el teclado.
4. **Respaldo fuera de la app**, para cuando cae internet o la red celular entera:
   - **Signal**: grupo del PEC armado de antemano.
   - **Zello**: walkie-talkie por datos, útil para el campo.
   - **Radios VHF/UHF**: Logística las reparte en la activación; ya está en su checklist.
   - **Mensajería satelital**, por ejemplo Garmin inReach, para Seguridad o Dirección si cae todo.

   Conviene dejarlo escrito en el protocolo y probarlo en cada simulacro.

## Puesta en marcha (modo nube)

Se necesitan:
- **Supabase**: base de datos, login y tiempo real. El plan gratis alcanza para empezar.
- **Netlify**: sitio y funciones.
- **Twilio**: SMS, y opcionalmente WhatsApp y llamada.

### Opción rápida: todo automático
`tools/setup-cloud.js` hace los pasos 1 y 2 completos: crea el proyecto, carga la base, configura el login, crea al primer administrador, crea el sitio, genera las claves de notificaciones push y publica.
```
SUPABASE_ACCESS_TOKEN=sbp_…  NETLIFY_AUTH_TOKEN=nfp_…  ADMIN_EMAIL=director@…  ADMIN_NAME="Nombre"  ADMIN_PHONE="+595 981 …" \
  node tools/setup-cloud.js
```
En **Windows** (PowerShell, dentro de la carpeta del proyecto):
```powershell
npm install
$env:SUPABASE_ACCESS_TOKEN="sbp_…"; $env:NETLIFY_AUTH_TOKEN="nfp_…"
$env:ADMIN_EMAIL="director@…"; $env:ADMIN_NAME="Nombre"; $env:ADMIN_PHONE="+595 981 …"
node tools/setup-cloud.js
```
Hace falta Node.js 18 o más nuevo (nodejs.org). Las variables duran solo mientras esté abierta esa ventana de PowerShell.

Al terminar muestra el **código de activación del primer administrador** (formato `XXXX-XXXX`): anotalo, se pide una sola vez para registrar tu huella y no queda guardado en ningún archivo.
Las claves generadas quedan en `.pec-setup.json`, que no se sube al repositorio. Twilio (SMS) se agrega después con las variables `TWILIO_*` y `ONLY=env,deploy`.

### 1. Supabase
1. Creá un proyecto **nuevo y separado** (no uses el de KALVIO ni el de InstructorLog).
2. Corré en el SQL Editor:
   1. `supabase/schema.sql` (tablas, roles, RLS, tiempo real),
   2. `supabase/seed.sql` (las 9 áreas y sus checklists).

   Se pueden volver a correr sin perder datos.
3. Configurá la autenticación:
   - **Authentication → Sign In / Providers → Email**: habilitado, *Confirm email* activado.
   - **Authentication → Sign In / Providers**: desactivá **Allow new users to sign up**. Solo entra quien da de alta un administrador.
   - **Authentication → Email Templates → Magic Link**: el cuerpo tiene que incluir el código `{{ .Token }}`. Por ejemplo: `Tu código para entrar al PEC es: {{ .Token }}`.
   - **Authentication → Sign In / Providers → Email**: *Email OTP Length* en **8** y *Email OTP Expiration* en **600** segundos.
   - **Authentication → URL Configuration → Site URL**: la URL de Netlify.
   - Recomendado: **SMTP propio** (por ejemplo Resend) en Authentication → Emails. El servidor de prueba de Supabase manda pocos emails por hora.
4. Primer administrador:
   1. En **Authentication → Users → Add user**, cargá tu email.
   2. En el SQL Editor corré:
      ```sql
      select pec_bootstrap_admin('tu@email.com', 'Tu Nombre', '+595 981 555 000');
      ```
   Quedás como Director del PEC, integrante de la Mesa Directiva y administrador. La consulta devuelve tu **código de activación**: lo vas a necesitar una vez, para registrar tu huella. Si lo perdés o vence, volvé a correr la misma consulta.
   El resto del padrón se carga desde la app: Equipos → Agregar persona.
5. En **Project Settings → API** copiá la *Project URL*, la *anon key* y la *service_role key*. La service_role key **nunca** va en el código ni en `config.js`.

### 2. Netlify
1. Nuevo sitio desde el repositorio. Si el PEC vive dentro de otro repo, poné esta carpeta como *Base directory*. `netlify.toml` ya define:
   - la publicación,
   - las funciones,
   - el reenvío automático cada minuto,
   - y el comando que genera `config.js`.
2. Cargá las variables de entorno (Site configuration → Environment variables):

| Variable | Para qué |
|---|---|
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Públicas. Activan el modo nube en el frontend. |
| `SUPABASE_SERVICE_ROLE_KEY` | **Secreta.** Solo la usan las funciones. |
| `SITE_URL` | Ej.: `https://pec-comunidad.netlify.app`. Links de confirmación y passkeys. |
| `RP_ID` | Opcional. Dominio de las passkeys; por defecto el de `SITE_URL`. **Si se cambia de dominio, hay que volver a registrar las huellas.** |
| `ACK_SECRET` | **Secreta.** Texto largo al azar (`openssl rand -hex 32`). Firma los links de confirmación de alertas. |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` | **Secretas.** Cuenta de Twilio. |
| `TWILIO_SMS_FROM` o `TWILIO_MESSAGING_SERVICE_SID` | Número o servicio de mensajería que manda los SMS. |
| `TWILIO_WHATSAPP_FROM` + `ALERT_WHATSAPP=1` | Opcional. WhatsApp además del SMS (sandbox hasta que Meta apruebe el número). |
| `TWILIO_VOICE_FROM` + `ALERT_VOICE=1` | Opcional. Llamada automática a quien no confirma. `VOICE_LANGUAGE` por defecto `es-MX`. |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Notificaciones push. Generalas con `npx web-push generate-vapid-keys`; el subject es `mailto:` + un email del PEC. |
| `DEFAULT_COUNTRY_CODE` | `595` (Paraguay) por defecto. Para teléfonos cargados sin `+`: `0981 555 120` se envía como `+595 981 555 120`. |
| `ESCALATE_MINUTES` | Minutos antes del reenvío automático (5 por defecto). |
| `ALERT_SMS_ONLY_ON_ESCALATION=1` | Opcional. Ahorra SMS: primero solo push, y SMS solo a quien no respondió. |
| `LOCK_MINUTES` | Opcional. La app se bloquea tras 15 minutos sin uso (por defecto). |

3. Deploy.

### 3. Twilio
1. Comprá un número con SMS (y voz, si vas a usar llamadas). Revisá en Twilio los requisitos para enviar SMS a Paraguay (remitente y registro) y, si querés que la gente responda por SMS, usá un número que reciba mensajes desde celulares paraguayos.
2. En el número, en **Messaging → A message comes in**, poné el webhook `https://TU-SITIO/.netlify/functions/sms-inbound` (HTTP POST). Ese es el puente SMS → app.
3. Para WhatsApp en sandbox, cada persona tiene que mandar primero el código `join …` al número del sandbox.

### 4. Cada integrante
1. Un administrador lo da de alta en **Equipos → Agregar persona**. La app le muestra al administrador un **código de activación** (`XXXX-XXXX`, vence en 7 días): se lo da **en persona o por llamada**, nunca por email.
2. La persona abre la URL en el teléfono y entra con su email: le llega un código de 8 dígitos.
3. Escribe el código de activación y registra su **huella o rostro**. Desde ahí entra con la huella, sin contraseña, y la app se bloquea si no la usa.
4. Agrega el PEC a la pantalla de inicio. En iPhone es obligatorio para recibir notificaciones: Compartir → Agregar a inicio.
5. En **Mi puesto** toca **Activar** para recibir alertas con el teléfono bloqueado.

**Teléfono perdido, robado o cambiado:** un administrador abre a la persona en Equipos → *Datos y roles* → **Restablecer acceso**. Se borran sus huellas, se cierran sus sesiones y la app muestra un código de activación nuevo para el teléfono nuevo. El teléfono anterior deja de servir al instante.

Hagan un simulacro con todos antes de necesitarlo. Una alerta de prueba a "Todo el PEC" muestra
quién tiene todo configurado: notificación, SMS y respuesta.

## Seguridad

**Para entrar hacen falta tres cosas, y ninguna alcanza sola:**

| | Qué es | Qué frena |
|---|---|---|
| 1. Email | Código de 8 dígitos al email, solo para emails cargados por un administrador (el registro abierto está apagado). Vence en 10 minutos. | Que entre alguien que no está en el padrón. |
| 2. Código de activación | Lo emite un administrador al dar de alta o restablecer, y lo entrega en persona o por llamada. Un solo uso, vence en 7 días, se bloquea con 5 intentos fallidos. En la base se guarda solo su hash. | Que alguien que entró al email de un integrante registre **su** teléfono. |
| 3. Huella o rostro | Passkey (WebAuthn): la huella no sale del teléfono y el servidor guarda solo una clave pública. Cada uso se verifica en el servidor, con protección contra respuestas repetidas. | Que alguien use un teléfono ajeno o una sesión robada. |

- **La base de datos lo exige, no solo la app.** Una sesión abierta solo con el código por email no ve ningún dato: las reglas de la base (RLS) solo responden a sesiones verificadas con huella (`verified_sessions`). Cada 30 días se vuelve a pedir la huella.
- **Otro dispositivo** (tablet, computadora): solo desde una sesión ya verificada con huella. La persona recibe un aviso en sus otros teléfonos (y por SMS si hay Twilio).
- **Bloqueo.**
  - La app se bloquea al abrirla y tras `LOCK_MINUTES` sin uso, y se desbloquea con la huella.
  - Sin señal, el desbloqueo se verifica en el mismo teléfono.
  - Si llega una alerta con la app bloqueada, suena igual, pero hay que desbloquear para ver el contenido.
- **Bajas y restablecimientos** cortan el acceso al instante: borran huellas, sesiones verificadas y suscripciones push. Al reactivar a alguien, entra con un código nuevo.
- **Registro de accesos.** Ingresos, activaciones, dispositivos nuevos o quitados, restablecimientos e intentos rechazados (código errado, huella desconocida), con hora, IP y tipo de dispositivo. Lo ven los administradores en Gestión → Accesos recientes.
- **Funciones de administrador** (`pec_bootstrap_admin`, `pec_issue_enroll_code`): la app no puede ejecutarlas. Solo el SQL Editor o las funciones del servidor.
- **Permisos en la base** (RLS): son los descritos en Roles. La `service_role` se usa solo dentro de las Netlify Functions.
- **El navegador solo ejecuta código del propio sitio** (Content-Security-Policy, sin scripts de terceros ni inline). Además: HTTPS obligatorio (HSTS), y el sitio no se puede incrustar en otra página.
- **Links de confirmación por SMS.** Van firmados (HMAC) por alerta y persona, sirven solo para responder esa alerta y vencen a los 7 días.
- **Webhooks de Twilio.** Se verifica la firma de Twilio.
- **Formulario público.** Tiene límite de 5 envíos cada 10 minutos por conexión y un campo trampa para bots.
- **Sin huella obligatoria** (no recomendado): `update pec_settings set require_passkey = false;` permite entrar solo con el email a quien todavía no registró huella.

### Pruebas de seguridad
```
node tests/login-security.test.js        # 46 casos: activación, huella, email robado, replay, 30 días, restablecer, bajas
psql -d <base de prueba> -f tests/supabase-stub.sql -f supabase/schema.sql -f supabase/seed.sql -f tests/rls.test.sql
```
La segunda corre en un Postgres local vacío (simula lo mínimo de Supabase) y prueba los permisos de cada rol y de las sesiones sin verificar: cada línea tiene que terminar en `t`.

## Archivos

```
index.html, app.css, app.js   sitio público + app
seed.js                       áreas, checklists y simulacro de ejemplo (modo demo)
data.js                       capa de datos: demo (localStorage) o nube (Supabase + tiempo real + cola sin señal)
auth.js                       acceso: código por email, huella / rostro, bloqueo, notificaciones push
config.js                     configuración pública (la genera tools/make-config.js en el deploy)
sw.js, manifest.webmanifest   app instalable, alertas push y uso con mala señal
ack.html, ack.js              página para confirmar una alerta desde el link del SMS
vendor/                       supabase-js y SimpleWebAuthn (copias locales: no dependen de un CDN en plena crisis)
supabase/schema.sql, seed.sql base de datos, roles y estructura inicial
netlify/functions/            dispatch-alert, alert-escalation, alert-ack, voice-ack, sms-inbound,
                              send-sms, push-subscribe, passkey, admin-members, public-report
tests/                        pruebas del login seguro y de los permisos de la base
```

## Probar en modo demo

El ingreso a la app es siempre con login. En la demo (sin servidor) el login es simulado, con el mismo recorrido que el real:
email (cualquiera sirve) → código del email `12345678` → código de activación `K7MN-4PQ2` → huella simulada.
La segunda vez en el mismo equipo pide la huella, y si se entra solo con el email muestra que no alcanza.

Abrí `index.html` en dos pestañas, ingresá en cada una y elegí una persona distinta, por ejemplo:
- Sara Kohan (Control Room) en la Sala,
- Iván Kaplan en el Campo.

Lo que hace una pestaña aparece en la otra: si Iván toca "Necesito apoyo", a Sara le suena la alerta.
Con Daniel Szpilman (Director del PEC) se ven el canal de la Mesa y el formulario de decisiones.
Con Gustavo Brener (Seguridad, campo) no se ven.

Nombres y teléfonos del simulacro son ficticios. Los checklists son un punto de partida: conviene
que cada responsable de área los ajuste a los protocolos reales del comité.

## Pendiente

- Revisar los checklists con cada área y cargar el padrón real.
- Dominio propio y SMTP propio para los emails de acceso.
- Aprobación de Meta para WhatsApp Business si se quiere WhatsApp fuera del sandbox.
- Probar con un número real de Twilio, en Paraguay (Tigo, Personal, Claro), la entrega de SMS y el webhook de respuesta.
