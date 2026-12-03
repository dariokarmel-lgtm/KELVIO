-- PEC: estructura inicial (áreas y checklists). Generado por tools/make-seed-sql.js.
-- Se puede volver a correr: no pisa responsables ni teléfonos ya cargados.

insert into areas (id, sort, name, full_name, lead, phone, mission, resp) values ('direccion', 0, 'Dirección PEC', 'Dirección PEC · Mesa Directiva', '', '', 'Conduce la respuesta, preside la Mesa Directiva y decide con la información validada por el Control Room.', '["Declarar y cambiar el nivel de crisis","Convocar a la Mesa Directiva y activar el PEC","Tomar las decisiones estratégicas con la Mesa Directiva y registrar su fundamento","Aprobar todo comunicado oficial","Autorizar recursos y gastos extraordinarios"]'::jsonb)
  on conflict (id) do update set sort = excluded.sort, name = excluded.name, full_name = excluded.full_name, mission = excluded.mission, resp = excluded.resp;
insert into checklist_items (id, area_id, sort, phase, text) values ('direccion-act-0', 'direccion', 0, 'act', 'Confirmar el nivel de crisis con el Control Room')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('direccion-act-1', 'direccion', 1, 'act', 'Convocar a la Mesa Directiva (presencial o virtual)')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('direccion-act-2', 'direccion', 2, 'act', 'Designar vocero oficial único')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('direccion-act-3', 'direccion', 3, 'act', 'Fijar hora de la primera reunión de situación')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('direccion-resp-4', 'direccion', 4, 'resp', 'Reunión de la Mesa Directiva cada 60 minutos')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('direccion-resp-5', 'direccion', 5, 'resp', 'Aprobar cada comunicado antes de publicarlo')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('direccion-resp-6', 'direccion', 6, 'resp', 'Revisar la lista "Para decidir" en cada reunión')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('direccion-resp-7', 'direccion', 7, 'resp', 'Mantener informada a la comisión directiva de la comunidad')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('direccion-cierre-8', 'direccion', 8, 'cierre', 'Declarar el fin de la crisis')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('direccion-cierre-9', 'direccion', 9, 'cierre', 'Convocar reunión de lecciones aprendidas (dentro de 72 h)')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('direccion-cierre-10', 'direccion', 10, 'cierre', 'Agradecer públicamente a equipos y voluntarios')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into areas (id, sort, name, full_name, lead, phone, mission, resp) values ('control', 1, 'Control Room', 'Control Room / Sala de situación', '', '', 'Recibe toda la información, la verifica, la prioriza y la distribuye. Es la única fuente de verdad del comité.', '["Registrar toda entrada: llamadas, medios, redes, áreas, autoridades","Verificar antes de difundir","Asignar prioridad y área responsable","Emitir el parte de situación periódico","Mantener la bitácora completa"]'::jsonb)
  on conflict (id) do update set sort = excluded.sort, name = excluded.name, full_name = excluded.full_name, mission = excluded.mission, resp = excluded.resp;
insert into checklist_items (id, area_id, sort, phase, text) values ('control-act-0', 'control', 0, 'act', 'Abrir la sala (física o virtual) y la línea de crisis')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('control-act-1', 'control', 1, 'act', 'Confirmar contacto con cada responsable de área')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('control-act-2', 'control', 2, 'act', 'Iniciar la bitácora con hora de inicio')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('control-act-3', 'control', 3, 'act', 'Activar monitoreo de medios y redes')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('control-resp-4', 'control', 4, 'resp', 'Parte de situación cada 30 minutos')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('control-resp-5', 'control', 5, 'resp', 'Revisar entradas P1 abiertas cada 10 minutos')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('control-resp-6', 'control', 6, 'resp', 'Cruzar todo rumor con al menos dos fuentes')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('control-resp-7', 'control', 7, 'resp', 'Mantener actualizado el estado de recursos')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('control-cierre-8', 'control', 8, 'cierre', 'Cerrar o derivar todas las entradas abiertas')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('control-cierre-9', 'control', 9, 'cierre', 'Exportar la bitácora completa')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('control-cierre-10', 'control', 10, 'cierre', 'Entregar resumen cronológico a la Mesa Directiva')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into areas (id, sort, name, full_name, lead, phone, mission, resp) values ('seguridad', 2, 'Seguridad', 'Seguridad', '', '', 'Protege a las personas y las instalaciones y coordina en el lugar con las fuerzas de seguridad.', '["Evaluar la amenaza en el lugar","Controlar accesos y perímetro","Coordinar evacuación o refugio","Trabajar con el oficial policial a cargo","Alertar y proteger a las demás instituciones de la red"]'::jsonb)
  on conflict (id) do update set sort = excluded.sort, name = excluded.name, full_name = excluded.full_name, mission = excluded.mission, resp = excluded.resp;
insert into checklist_items (id, area_id, sort, phase, text) values ('seguridad-act-0', 'seguridad', 0, 'act', 'Evaluar la amenaza y reportar al Control Room')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('seguridad-act-1', 'seguridad', 1, 'act', 'Decidir evacuación o permanencia junto al Director del PEC')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('seguridad-act-2', 'seguridad', 2, 'act', 'Asegurar el perímetro y controlar accesos')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('seguridad-act-3', 'seguridad', 3, 'act', 'Alertar a las demás instituciones de la red')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('seguridad-resp-4', 'seguridad', 4, 'resp', 'Reporte al Control Room cada 15 minutos')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('seguridad-resp-5', 'seguridad', 5, 'resp', 'Registrar quién entra y sale del perímetro')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('seguridad-resp-6', 'seguridad', 6, 'resp', 'Coordinar con el oficial a cargo en el lugar')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('seguridad-resp-7', 'seguridad', 7, 'resp', 'Revisar vehículos y objetos sospechosos')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('seguridad-cierre-8', 'seguridad', 8, 'cierre', 'Confirmar instalaciones aseguradas')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('seguridad-cierre-9', 'seguridad', 9, 'cierre', 'Entregar informe de seguridad')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('seguridad-cierre-10', 'seguridad', 10, 'cierre', 'Ajustar el nivel de alerta de la red')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into areas (id, sort, name, full_name, lead, phone, mission, resp) values ('medicos', 3, 'Médicos', 'Médicos / Salud', '', '', 'Atiende a heridos y afectados, coordina con el sistema de emergencias y registra cada derivación.', '["Triage y primera atención","Coordinación con ambulancias y SAME","Registro de atendidos y hospitales de derivación","Personas con medicación o enfermedades crónicas","Botiquines y desfibriladores (DEA)"]'::jsonb)
  on conflict (id) do update set sort = excluded.sort, name = excluded.name, full_name = excluded.full_name, mission = excluded.mission, resp = excluded.resp;
insert into checklist_items (id, area_id, sort, phase, text) values ('medicos-act-0', 'medicos', 0, 'act', 'Montar puesto de atención y triage')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('medicos-act-1', 'medicos', 1, 'act', 'Confirmar DEA y botiquín disponibles')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('medicos-act-2', 'medicos', 2, 'act', 'Contactar al servicio de emergencias')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('medicos-act-3', 'medicos', 3, 'act', 'Listar hospitales de derivación')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('medicos-resp-4', 'medicos', 4, 'resp', 'Registrar cada atención: nombre, estado, derivación')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('medicos-resp-5', 'medicos', 5, 'resp', 'Informar al Control Room sin datos personales públicos')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('medicos-resp-6', 'medicos', 6, 'resp', 'Derivar a Psicólogos los casos de shock')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('medicos-resp-7', 'medicos', 7, 'resp', 'Reponer insumos')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('medicos-cierre-8', 'medicos', 8, 'cierre', 'Seguimiento de las personas derivadas')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('medicos-cierre-9', 'medicos', 9, 'cierre', 'Informe médico final para la Mesa Directiva')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('medicos-cierre-10', 'medicos', 10, 'cierre', 'Revisar y reponer equipamiento')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into areas (id, sort, name, full_name, lead, phone, mission, resp) values ('psicologos', 4, 'Psicólogos', 'Psicólogos / Contención', '', '', 'Brinda primeros auxilios psicológicos a afectados, familias y a los propios equipos.', '["Primera ayuda psicológica","Espacio de contención para familias","Acompañar notificaciones difíciles","Cuidar al equipo de crisis","Seguimiento posterior"]'::jsonb)
  on conflict (id) do update set sort = excluded.sort, name = excluded.name, full_name = excluded.full_name, mission = excluded.mission, resp = excluded.resp;
insert into checklist_items (id, area_id, sort, phase, text) values ('psicologos-act-0', 'psicologos', 0, 'act', 'Habilitar espacio de contención lejos de la prensa')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('psicologos-act-1', 'psicologos', 1, 'act', 'Asignar un psicólogo por grupo: alumnos, familias, personal')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('psicologos-act-2', 'psicologos', 2, 'act', 'Coordinar con Médicos los casos de shock')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('psicologos-resp-3', 'psicologos', 3, 'resp', 'Registrar personas atendidas y necesidades')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('psicologos-resp-4', 'psicologos', 4, 'resp', 'Acompañar a las familias en el punto de reunión')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('psicologos-resp-5', 'psicologos', 5, 'resp', 'Rotar equipos cada 3 horas')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('psicologos-resp-6', 'psicologos', 6, 'resp', 'Detectar personas en riesgo para seguimiento')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('psicologos-cierre-7', 'psicologos', 7, 'cierre', 'Plan de seguimiento a 48 h y a 1 semana')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('psicologos-cierre-8', 'psicologos', 8, 'cierre', 'Descompresión para el equipo de crisis')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('psicologos-cierre-9', 'psicologos', 9, 'cierre', 'Material de orientación para familias')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into areas (id, sort, name, full_name, lead, phone, mission, resp) values ('logistica', 5, 'Logística', 'Logística', '', '', 'Provee lugares, transporte, insumos, comida y comunicaciones a todas las áreas.', '["Punto de reunión y espacios alternativos","Transporte","Agua, alimentos e insumos","Radios, cargadores y conectividad","Turnos de voluntarios operativos"]'::jsonb)
  on conflict (id) do update set sort = excluded.sort, name = excluded.name, full_name = excluded.full_name, mission = excluded.mission, resp = excluded.resp;
insert into checklist_items (id, area_id, sort, phase, text) values ('logistica-act-0', 'logistica', 0, 'act', 'Habilitar punto de reunión alternativo')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('logistica-act-1', 'logistica', 1, 'act', 'Disponer transporte para traslados')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('logistica-act-2', 'logistica', 2, 'act', 'Entregar radios y cargadores a responsables')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('logistica-act-3', 'logistica', 3, 'act', 'Abastecer agua y comida para afectados')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('logistica-resp-4', 'logistica', 4, 'resp', 'Inventario de todo lo entregado')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('logistica-resp-5', 'logistica', 5, 'resp', 'Atender pedidos de las áreas vía Control Room')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('logistica-resp-6', 'logistica', 6, 'resp', 'Organizar turnos de voluntarios')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('logistica-resp-7', 'logistica', 7, 'resp', 'Prever recursos para las próximas 6 horas')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('logistica-cierre-8', 'logistica', 8, 'cierre', 'Recuperar equipos prestados')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('logistica-cierre-9', 'logistica', 9, 'cierre', 'Rendición de gastos')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('logistica-cierre-10', 'logistica', 10, 'cierre', 'Reponer el stock de emergencia')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into areas (id, sort, name, full_name, lead, phone, mission, resp) values ('comunicacion', 6, 'Comunicación', 'Comunicación y Prensa', '', '', 'Una sola voz hacia afuera: comunicados, medios y redes, siempre con información verificada.', '["Redactar comunicados","Atender a periodistas","Monitorear y responder en redes","Desmentir rumores","Mensajes a la comunidad y a las familias"]'::jsonb)
  on conflict (id) do update set sort = excluded.sort, name = excluded.name, full_name = excluded.full_name, mission = excluded.mission, resp = excluded.resp;
insert into checklist_items (id, area_id, sort, phase, text) values ('comunicacion-act-0', 'comunicacion', 0, 'act', 'Mensaje inicial de calma, sin datos no confirmados')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('comunicacion-act-1', 'comunicacion', 1, 'act', 'Definir punto de prensa lejos de las familias')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('comunicacion-act-2', 'comunicacion', 2, 'act', 'Coordinar monitoreo de redes con el Control Room')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('comunicacion-resp-3', 'comunicacion', 3, 'resp', 'Nada sale sin verificación del Control Room y aprobación del Director del PEC')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('comunicacion-resp-4', 'comunicacion', 4, 'resp', 'Atender medios solo con el vocero designado')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('comunicacion-resp-5', 'comunicacion', 5, 'resp', 'Actualizaciones a hora fija')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('comunicacion-resp-6', 'comunicacion', 6, 'resp', 'Registrar toda consulta de medios en el Control Room')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('comunicacion-cierre-7', 'comunicacion', 7, 'cierre', 'Comunicado de cierre')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('comunicacion-cierre-8', 'comunicacion', 8, 'cierre', 'Agradecimientos públicos')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('comunicacion-cierre-9', 'comunicacion', 9, 'cierre', 'Archivar todo lo publicado')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into areas (id, sort, name, full_name, lead, phone, mission, resp) values ('enlace', 7, 'Enlace', 'Enlace con autoridades', '', '', 'Canal único con policía, bomberos, fiscalía, gobierno y las instituciones centrales de la comunidad.', '["Contacto con fuerzas de seguridad y fiscalía","Contacto con gobierno local y nacional","Instituciones centrales de la comunidad y embajada","Pedidos de custodia, permisos y trámites"]'::jsonb)
  on conflict (id) do update set sort = excluded.sort, name = excluded.name, full_name = excluded.full_name, mission = excluded.mission, resp = excluded.resp;
insert into checklist_items (id, area_id, sort, phase, text) values ('enlace-act-0', 'enlace', 0, 'act', 'Contactar al oficial a cargo y registrar nombre y teléfono')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('enlace-act-1', 'enlace', 1, 'act', 'Informar a las instituciones centrales de la comunidad')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('enlace-act-2', 'enlace', 2, 'act', 'Acordar horarios de actualización con las autoridades')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('enlace-resp-3', 'enlace', 3, 'resp', 'Pasar cada novedad oficial al Control Room')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('enlace-resp-4', 'enlace', 4, 'resp', 'Pedir confirmación oficial de datos sensibles')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('enlace-resp-5', 'enlace', 5, 'resp', 'Gestionar pedidos de custodia adicional')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('enlace-cierre-6', 'enlace', 6, 'cierre', 'Registrar compromisos asumidos por las autoridades')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('enlace-cierre-7', 'enlace', 7, 'cierre', 'Nota de agradecimiento')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into areas (id, sort, name, full_name, lead, phone, mission, resp) values ('rabinato', 8, 'Rabinato', 'Rabinato y asuntos religiosos', '', '', 'Guía halájica, acompañamiento espiritual y coordinación con la Jevrá Kadishá si fuera necesario.', '["Consultas halájicas: Shabat, festividades, pikúaj néfesh","Acompañamiento espiritual","Coordinación con la Jevrá Kadishá","Tefilot y actos comunitarios"]'::jsonb)
  on conflict (id) do update set sort = excluded.sort, name = excluded.name, full_name = excluded.full_name, mission = excluded.mission, resp = excluded.resp;
insert into checklist_items (id, area_id, sort, phase, text) values ('rabinato-act-0', 'rabinato', 0, 'act', 'Definir criterios para Shabat o Iom Tov si la crisis se extiende')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('rabinato-act-1', 'rabinato', 1, 'act', 'Ponerse a disposición en el espacio de contención')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('rabinato-act-2', 'rabinato', 2, 'act', 'Contactar a la Jevrá Kadishá si hay víctimas fatales')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('rabinato-resp-3', 'rabinato', 3, 'resp', 'Acompañar a las familias junto a Psicólogos')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('rabinato-resp-4', 'rabinato', 4, 'resp', 'Responder consultas halájicas del comité')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('rabinato-resp-5', 'rabinato', 5, 'resp', 'Preparar Tehilim y tefilá comunitaria')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('rabinato-cierre-6', 'rabinato', 6, 'cierre', 'Acto o tefilá comunitaria')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;
insert into checklist_items (id, area_id, sort, phase, text) values ('rabinato-cierre-7', 'rabinato', 7, 'cierre', 'Seguimiento espiritual de las familias afectadas')
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;

insert into crisis_state (id) values (1) on conflict (id) do nothing;
