# PEC · Plan de Emergencia Comunitario

App + sitio web del PEC: canal de alerta, canal de comunicación entre la sala de crisis y los
equipos en el campo, y herramienta de gestión de la crisis. Es un proyecto aparte de KALVIO:
vive en esta carpeta y no comparte código ni datos con la app de check-in.

Se abre con `crisis/index.html`, sin build. Al deployar en Netlify queda en `/crisis/`.

## Qué incluye

**Sitio público** (`#inicio`)
- Quiénes somos y cómo trabaja el comité (diagrama: la información entra al Control Room y
  sale hacia cada área).
- Las 9 áreas con su misión.
- Formulario **Reportar información**: lo que manda la gente entra directo a la cola del
  Control Room como entrada "Comunidad (web)", sin verificar.

**App interna** (`#entrar`). Cada persona elige su nombre del padrón del PEC y si hoy está en
la **Sala de crisis** o en el **Campo**. Quien está en el campo entra a "Mi puesto"; quien está en
la sala, al Tablero.

| Pantalla | Para qué |
|---|---|
| Mi puesto | La pantalla del teléfono en el campo: botón **Necesito apoyo** (crea una entrada P1 y hace sonar una alerta en la sala), mi estado (disponible, en camino, en posición, ocupado, necesita apoyo, fuera de servicio), mi ubicación (a mano o por GPS), **reporte rápido al Control Room**, alertas, tareas de mi área y últimos mensajes. |
| Alertas | Enviar alerta (activación, urgente, informativa) a todo el PEC, a la sala, al campo o a un área. Quien la recibe ve una pantalla roja con sonido y vibración y responde: recibido, en camino, en posición o no disponible. La sala ve quién respondió y quién no, y puede volver a alertar solo a los que faltan. |
| Mensajes | Canales: General PEC, Sala de crisis, Equipos en campo y uno por área. Mensajes urgentes resaltados. Cualquier mensaje se pasa al Control Room con un toque. |
| Equipos | Quién está en la sala y quién en el campo, con estado, ubicación, hace cuánto actualizó y si respondió la última alerta. La sala puede corregir el estado de alguien que avisa por teléfono. Alta de personas nuevas. |
| Tablero | Nivel de crisis, reloj, entradas abiertas, críticas, fuera de plazo, pendientes de decisión, gente en posición en el campo y pedidos de apoyo. Barra por área con el checklist. Última alerta con sus respuestas, equipos en campo y mensajes que llegan del campo. |
| Control Room | Alta de entradas (fuente, prioridad P1–P4, verificación, áreas, "requiere decisión"). Cola ordenada por prioridad y antigüedad, con plazo de triage (P1 5 min, P2 15, P3 60). Detalle de cada entrada: estado, verificación, asignación, novedades y tareas para áreas. Botón **Parte de situación** que arma el resumen para la reunión. |
| Áreas | Por área: misión, responsable, checklist por fase (activación / respuesta / cierre) con quién y cuándo marcó cada ítem, tareas, entradas asignadas y responsabilidades. |
| Decisiones | Lo que espera decisión de Presidencia y el registro de decisiones con fundamento. Cada área afectada recibe una tarea automáticamente. |
| Bitácora | Todo lo que pasó, con hora y autor. Búsqueda y copia como texto para el informe posterior. |
| Gestión | Activar / cerrar crisis, nivel y fase, responsables y teléfonos de área, exportar / importar JSON, cargar el simulacro de ejemplo. |

## Contenido

`seed.js` tiene las áreas, responsabilidades y checklists, y un **simulacro de ejemplo**
(amenaza telefónica en una escuela) para ver la app funcionando. Nombres y teléfonos son
ficticios. Los checklists son un punto de partida razonable: conviene que cada responsable
de área los revise y los ajuste a los protocolos reales del comité.

## Cómo probar sala y campo en una sola computadora

Abrí la app en dos pestañas. En cada una tocá tu nombre (arriba a la derecha) y elegí una
persona distinta: por ejemplo Sara Kohan en la Sala y Iván Kaplan en el Campo. La identidad
se guarda por pestaña. Lo que hace una pestaña aparece en la otra: si Iván toca "Necesito
apoyo", a Sara le suena la alerta.

## Limitación importante: los datos todavía no se comparten entre dispositivos

Hoy todo se guarda en el navegador (`localStorage`) y se sincroniza solo entre pestañas del
mismo equipo. Para que funcione de verdad como **canal de comunicación y de alerta** entre
teléfonos distintos hacen falta dos cosas que todavía no están:

1. **Base compartida en tiempo real**, para que los mensajes, estados y respuestas a las
   alertas lleguen al instante a todos los dispositivos.
2. **Aviso fuera de la app**: hoy la alerta suena solo si la app está abierta. Para despertar a
   alguien con el teléfono bloqueado hace falta notificación push (PWA instalada en el
   teléfono) y, como respaldo, SMS / WhatsApp / llamada automática por Twilio.

Próximo paso: el mismo patrón que KALVIO, en un proyecto de Supabase separado.
- Tablas `crises`, `items`, `notes`, `tasks`, `decisions`, `checklist_items`, `log`, `members`.
- Supabase Auth para los miembros, con RLS por rol (por ejemplo, solo Presidencia registra
  decisiones y solo Control Room cambia prioridad y verificación).
- Supabase Realtime para que la cola y el tablero se actualicen solos en todos los
  dispositivos.
- El formulario público, a una Netlify Function con límite de envíos para evitar spam.
- Tablas también para `members`, `messages`, `alerts` y `alert_acks`.
- Alertas: Netlify Function que manda push + SMS/WhatsApp (Twilio, como en KALVIO) a cada
  destinatario, con un link para confirmar sin abrir la app; reintento automático a los que
  no respondieron en X minutos.
- PWA instalable (manifest + service worker) para notificaciones push y uso con mala señal.
