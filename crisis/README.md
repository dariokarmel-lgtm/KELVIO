# MATZAV · Sala de Crisis Comunitaria

App + sitio web para el comité de crisis de la comunidad. Es un proyecto aparte de KALVIO:
vive en esta carpeta y no comparte código ni datos con la app de check-in.

Se abre con `crisis/index.html`, sin build. Al deployar en Netlify queda en `/crisis/`.

## Qué incluye

**Sitio público** (`#inicio`)
- Quiénes somos y cómo trabaja el comité (diagrama: la información entra al Control Room y
  sale hacia cada área).
- Las 9 áreas con su misión.
- Formulario **Reportar información**: lo que manda la gente entra directo a la cola del
  Control Room como entrada "Comunidad (web)", sin verificar.

**App interna** (`#tablero` en adelante). Cada dispositivo se identifica con nombre y área,
y eso queda en cada acción de la bitácora.

| Pantalla | Para qué |
|---|---|
| Tablero | Nivel de crisis, reloj desde el inicio, entradas abiertas, críticas, fuera de plazo y pendientes de decisión. Una barra por área con el avance de su checklist. |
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

## Limitación importante: los datos todavía no se comparten entre dispositivos

Hoy todo se guarda en el navegador (`localStorage`) y se sincroniza solo entre pestañas del
mismo equipo. Sirve para probar, para un simulacro en una sola computadora o para la pantalla
del Control Room, pero **no** para que el médico vea en su teléfono lo que cargó el Control
Room.

Próximo paso: el mismo patrón que KALVIO, en un proyecto de Supabase separado.
- Tablas `crises`, `items`, `notes`, `tasks`, `decisions`, `checklist_items`, `log`, `members`.
- Supabase Auth para los miembros, con RLS por rol (por ejemplo, solo Presidencia registra
  decisiones y solo Control Room cambia prioridad y verificación).
- Supabase Realtime para que la cola y el tablero se actualicen solos en todos los
  dispositivos.
- El formulario público, a una Netlify Function con límite de envíos para evitar spam.
- Opcional: avisos por SMS o WhatsApp (Twilio, como en KALVIO) cuando entra un P1 o se
  asigna una entrada a un área.
