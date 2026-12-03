/* PEC (Plan de Emergencia Comunitario) — datos iniciales: áreas, responsabilidades, checklists y un simulacro de ejemplo.
   Todo lo que está acá es contenido de ejemplo: nombres y teléfonos son ficticios. */
window.PEC_AREAS = [
  { id: 'direccion', name: 'Dirección PEC', full: 'Dirección PEC · Mesa Directiva', lead: 'Daniel Szpilman', phone: '0981 555 101',
    mission: 'Conduce la respuesta, preside la Mesa Directiva y decide con la información validada por el Control Room.',
    resp: ['Declarar y cambiar el nivel de crisis', 'Convocar a la Mesa Directiva y activar el PEC', 'Tomar las decisiones estratégicas con la Mesa Directiva y registrar su fundamento', 'Aprobar todo comunicado oficial', 'Autorizar recursos y gastos extraordinarios'],
    check: {
      act: ['Confirmar el nivel de crisis con el Control Room', 'Convocar a la Mesa Directiva (presencial o virtual)', 'Designar vocero oficial único', 'Fijar hora de la primera reunión de situación'],
      resp: ['Reunión de la Mesa Directiva cada 60 minutos', 'Aprobar cada comunicado antes de publicarlo', 'Revisar la lista "Para decidir" en cada reunión', 'Mantener informada a la comisión directiva de la comunidad'],
      cierre: ['Declarar el fin de la crisis', 'Convocar reunión de lecciones aprendidas (dentro de 72 h)', 'Agradecer públicamente a equipos y voluntarios'] } },
  { id: 'control', name: 'Control Room', full: 'Control Room / Sala de situación', lead: 'Sara Kohan', phone: '0981 555 102',
    mission: 'Recibe toda la información, la verifica, la prioriza y la distribuye. Es la única fuente de verdad del comité.',
    resp: ['Registrar toda entrada: llamadas, medios, redes, áreas, autoridades', 'Verificar antes de difundir', 'Asignar prioridad y área responsable', 'Emitir el parte de situación periódico', 'Mantener la bitácora completa'],
    check: {
      act: ['Abrir la sala (física o virtual) y la línea de crisis', 'Confirmar contacto con cada responsable de área', 'Iniciar la bitácora con hora de inicio', 'Activar monitoreo de medios y redes'],
      resp: ['Parte de situación cada 30 minutos', 'Revisar entradas P1 abiertas cada 10 minutos', 'Cruzar todo rumor con al menos dos fuentes', 'Mantener actualizado el estado de recursos'],
      cierre: ['Cerrar o derivar todas las entradas abiertas', 'Exportar la bitácora completa', 'Entregar resumen cronológico a la Mesa Directiva'] } },
  { id: 'seguridad', name: 'Seguridad', full: 'Seguridad', lead: 'Ariel Benítez', phone: '0981 555 103',
    mission: 'Protege a las personas y las instalaciones y coordina en el lugar con las fuerzas de seguridad.',
    resp: ['Evaluar la amenaza en el lugar', 'Controlar accesos y perímetro', 'Coordinar evacuación o refugio', 'Trabajar con el oficial policial a cargo', 'Alertar y proteger a las demás instituciones de la red'],
    check: {
      act: ['Evaluar la amenaza y reportar al Control Room', 'Decidir evacuación o permanencia junto al Director del PEC', 'Asegurar el perímetro y controlar accesos', 'Alertar a las demás instituciones de la red'],
      resp: ['Reporte al Control Room cada 15 minutos', 'Registrar quién entra y sale del perímetro', 'Coordinar con el oficial a cargo en el lugar', 'Revisar vehículos y objetos sospechosos'],
      cierre: ['Confirmar instalaciones aseguradas', 'Entregar informe de seguridad', 'Ajustar el nivel de alerta de la red'] } },
  { id: 'medicos', name: 'Médicos', full: 'Médicos / Salud', lead: 'Dra. Miriam Lew', phone: '0981 555 104',
    mission: 'Atiende a heridos y afectados, coordina con el sistema de emergencias y registra cada derivación.',
    resp: ['Triage y primera atención', 'Coordinación con ambulancias y el SEME (141)', 'Registro de atendidos y hospitales de derivación', 'Personas con medicación o enfermedades crónicas', 'Botiquines y desfibriladores (DEA)'],
    check: {
      act: ['Montar puesto de atención y triage', 'Confirmar DEA y botiquín disponibles', 'Contactar al servicio de emergencias', 'Listar hospitales de derivación'],
      resp: ['Registrar cada atención: nombre, estado, derivación', 'Informar al Control Room sin datos personales públicos', 'Derivar a Psicólogos los casos de shock', 'Reponer insumos'],
      cierre: ['Seguimiento de las personas derivadas', 'Informe médico final para la Mesa Directiva', 'Revisar y reponer equipamiento'] } },
  { id: 'psicologos', name: 'Psicólogos', full: 'Psicólogos / Contención', lead: 'Lic. Tamara Roitman', phone: '0981 555 105',
    mission: 'Brinda primeros auxilios psicológicos a afectados, familias y a los propios equipos.',
    resp: ['Primera ayuda psicológica', 'Espacio de contención para familias', 'Acompañar notificaciones difíciles', 'Cuidar al equipo de crisis', 'Seguimiento posterior'],
    check: {
      act: ['Habilitar espacio de contención lejos de la prensa', 'Asignar un psicólogo por grupo: alumnos, familias, personal', 'Coordinar con Médicos los casos de shock'],
      resp: ['Registrar personas atendidas y necesidades', 'Acompañar a las familias en el punto de reunión', 'Rotar equipos cada 3 horas', 'Detectar personas en riesgo para seguimiento'],
      cierre: ['Plan de seguimiento a 48 h y a 1 semana', 'Descompresión para el equipo de crisis', 'Material de orientación para familias'] } },
  { id: 'logistica', name: 'Logística', full: 'Logística', lead: 'Marcos Finkel', phone: '0981 555 106',
    mission: 'Provee lugares, transporte, insumos, comida y comunicaciones a todas las áreas.',
    resp: ['Punto de reunión y espacios alternativos', 'Transporte', 'Agua, alimentos e insumos', 'Radios, cargadores y conectividad', 'Turnos de voluntarios operativos'],
    check: {
      act: ['Habilitar punto de reunión alternativo', 'Disponer transporte para traslados', 'Entregar radios y cargadores a responsables', 'Abastecer agua y comida para afectados'],
      resp: ['Inventario de todo lo entregado', 'Atender pedidos de las áreas vía Control Room', 'Organizar turnos de voluntarios', 'Prever recursos para las próximas 6 horas'],
      cierre: ['Recuperar equipos prestados', 'Rendición de gastos', 'Reponer el stock de emergencia'] } },
  { id: 'comunicacion', name: 'Comunicación', full: 'Comunicación y Prensa', lead: 'Ruth Goldberg', phone: '0981 555 107',
    mission: 'Una sola voz hacia afuera: comunicados, medios y redes, siempre con información verificada.',
    resp: ['Redactar comunicados', 'Atender a periodistas', 'Monitorear y responder en redes', 'Desmentir rumores', 'Mensajes a la comunidad y a las familias'],
    check: {
      act: ['Mensaje inicial de calma, sin datos no confirmados', 'Definir punto de prensa lejos de las familias', 'Coordinar monitoreo de redes con el Control Room'],
      resp: ['Nada sale sin verificación del Control Room y aprobación del Director del PEC', 'Atender medios solo con el vocero designado', 'Actualizaciones a hora fija', 'Registrar toda consulta de medios en el Control Room'],
      cierre: ['Comunicado de cierre', 'Agradecimientos públicos', 'Archivar todo lo publicado'] } },
  { id: 'enlace', name: 'Enlace', full: 'Enlace con autoridades', lead: 'Jonathan Waisman', phone: '0981 555 108',
    mission: 'Canal único con policía, bomberos, fiscalía, gobierno y las instituciones centrales de la comunidad.',
    resp: ['Contacto con fuerzas de seguridad y fiscalía', 'Contacto con gobierno local y nacional', 'Instituciones centrales de la comunidad y embajada', 'Pedidos de custodia, permisos y trámites'],
    check: {
      act: ['Contactar al oficial a cargo y registrar nombre y teléfono', 'Informar a las instituciones centrales de la comunidad', 'Acordar horarios de actualización con las autoridades'],
      resp: ['Pasar cada novedad oficial al Control Room', 'Pedir confirmación oficial de datos sensibles', 'Gestionar pedidos de custodia adicional'],
      cierre: ['Registrar compromisos asumidos por las autoridades', 'Nota de agradecimiento'] } },
  { id: 'rabinato', name: 'Rabinato', full: 'Rabinato y asuntos religiosos', lead: 'Rab. Eliahu Mizrahi', phone: '0981 555 109',
    mission: 'Guía halájica, acompañamiento espiritual y coordinación con la Jevrá Kadishá si fuera necesario.',
    resp: ['Consultas halájicas: Shabat, festividades, pikúaj néfesh', 'Acompañamiento espiritual', 'Coordinación con la Jevrá Kadishá', 'Tefilot y actos comunitarios'],
    check: {
      act: ['Definir criterios para Shabat o Iom Tov si la crisis se extiende', 'Ponerse a disposición en el espacio de contención', 'Contactar a la Jevrá Kadishá si hay víctimas fatales'],
      resp: ['Acompañar a las familias junto a Psicólogos', 'Responder consultas halájicas del comité', 'Preparar Tehilim y tefilá comunitaria'],
      cierre: ['Acto o tefilá comunitaria', 'Seguimiento espiritual de las familias afectadas'] } }
];

window.PEC_SEED = function () {
  const now = Date.now(), m = n => now - n * 60000;
  let k = 0; const id = () => 's' + (++k);
  const doneAct = { direccion: 4, control: 4, seguridad: 4, medicos: 3, psicologos: 2, logistica: 3, comunicacion: 2, enlace: 2, rabinato: 1 };
  const areas = window.PEC_AREAS.map(a => {
    const list = [];
    ['act', 'resp', 'cierre'].forEach(ph => a.check[ph].forEach((t, i) => {
      const done = ph === 'act' ? i < (doneAct[a.id] || 0) : (ph === 'resp' && i === 0 && ['control', 'seguridad'].includes(a.id));
      list.push({ id: id(), phase: ph, text: t, done, by: done ? a.lead : '', at: done ? m(48 - i * 6) : 0 });
    }));
    return { id: a.id, name: a.name, full: a.full, lead: a.lead, phone: a.phone, mission: a.mission, resp: a.resp.slice(), checklist: list };
  });
  const it = (min, source, pri, status, ver, title, detail, reporter, areas, extra) => Object.assign({
    id: id(), ts: m(min), updatedAt: m(Math.max(0, min - 3)), source, pri, status, ver, title, detail, reporter, contact: '', location: '',
    areas, decide: false, notes: [] }, extra || {});
  const items = [
    it(52, 'Llamada externa', 1, 'asignado', 'ok', 'Llamada anónima con amenaza de bomba en la escuela',
      'Recibida en secretaría a las 9:05. Voz masculina, unos 20 segundos. Dijo "antes del mediodía". Número oculto.', 'Secretaría escolar, Laura M.', ['seguridad', 'enlace'],
      { location: 'Escuela Comunitaria Sur', notes: [{ id: id(), ts: m(50), by: 'Sara Kohan · Control Room', text: 'Confirmado con la directora: la llamada ocurrió. Se activa protocolo.' }] }),
    it(45, 'Equipo en campo', 1, 'curso', 'ok', 'Evacuación completa: 312 alumnos y 41 adultos en la plaza',
      'Evacuación terminada 9:21. Conteo por grado coincide con la asistencia del día. Falta confirmar 2 docentes que estaban de licencia.', 'Ariel Benítez · Seguridad', ['seguridad', 'logistica', 'psicologos'],
      { location: 'Plaza frente a la escuela' }),
    it(31, 'Redes sociales', 2, 'curso', 'falso', 'Publicación en redes afirma que hay heridos en la escuela',
      'Cuenta anónima, 1.200 compartidos. Médicos confirma que no hay ningún herido.', 'Monitoreo de redes', ['comunicacion'],
      { notes: [{ id: id(), ts: m(24), by: 'Dra. Miriam Lew · Médicos', text: 'Sin heridos. Solo dos alumnas con crisis de ansiedad.' }, { id: id(), ts: m(22), by: 'Sara Kohan · Control Room', text: 'Marcado como falso. Comunicación prepara desmentida.' }] }),
    it(26, 'Medios', 3, 'nuevo', 'sin', 'Periodista de radio pide declaración en vivo', 'Pide salir al aire a las 10:30. Dejó teléfono.', 'Radio local', ['comunicacion'], { contact: '0981 555 177' }),
    it(19, 'Comunidad (web)', 2, 'nuevo', 'sin', 'Padres se concentran en la puerta principal pidiendo información',
      'Unas 60 personas. Algunos intentan entrar al perímetro.', 'Formulario web: Gabriela S.', [], { location: 'Puerta principal' }),
    it(15, 'Autoridades', 2, 'asignado', 'ok', 'Brigada de explosivos llega en 20 minutos y pide el plano del edificio',
      'El oficial a cargo pide plano con salas, sótano y tableros eléctricos.', 'Comisario Herrera vía Enlace', ['enlace', 'logistica']),
    it(11, 'Equipo en campo', 3, 'curso', 'ok', 'Dos alumnas con crisis de ansiedad atendidas en el puesto médico',
      'Estables. Se avisó a sus familias. Pasan con Psicólogos.', 'Dra. Miriam Lew · Médicos', ['medicos', 'psicologos']),
    it(6, 'Llamada externa', 2, 'verificando', 'sin', 'Otra institución de la red reporta una llamada similar',
      'Club comunitario del barrio norte dice haber recibido una amenaza parecida hace 10 minutos.', 'Guardia del club', ['seguridad'], { decide: true }),
    it(4, 'Equipo en campo', 4, 'resuelto', 'ok', 'Llegaron agua y dos micros a la plaza', 'Disponibles para traslado si se decide.', 'Marcos Finkel · Logística', ['logistica']),
    it(2, 'Medios', 3, 'nuevo', 'sin', 'Canal de TV pregunta si la escuela abre mañana', 'Quieren respuesta antes del noticiero de las 13.', 'Producción de noticiero', ['direccion'], { decide: true })
  ];
  const tasks = [
    { id: id(), area: 'comunicacion', text: 'Borrador de mensaje a padres por WhatsApp para aprobar', done: false, ts: m(28), from: '' },
    { id: id(), area: 'comunicacion', text: 'Desmentida en redes: no hay heridos', done: false, ts: m(22), from: items[2].id },
    { id: id(), area: 'logistica', text: 'Llevar el plano del edificio al oficial de la brigada', done: false, ts: m(14), from: items[5].id },
    { id: id(), area: 'psicologos', text: 'Armar grupos de contención por grado en la plaza', done: true, ts: m(40), from: items[1].id },
    { id: id(), area: 'seguridad', text: 'Confirmar paradero de los 2 docentes de licencia', done: false, ts: m(38), from: items[1].id }
  ];
  const decisions = [
    { id: id(), ts: m(48), text: 'Evacuación total del edificio hacia la plaza', why: 'Amenaza con horario. El protocolo indica evacuar ante amenaza no descartada.', by: 'Daniel Szpilman · Dirección PEC', areas: ['seguridad', 'logistica'] },
    { id: id(), ts: m(29), text: 'Vocero único: Ruth Goldberg', why: 'Evitar mensajes contradictorios. Nadie más habla con medios.', by: 'Daniel Szpilman · Dirección PEC', areas: ['comunicacion'] }
  ];
  const log = [
    { id: id(), ts: m(53), who: 'Sara Kohan · Control Room', text: 'Crisis activada: Simulacro · Amenaza en Escuela Comunitaria Sur. Nivel: Crisis.' },
    { id: id(), ts: m(52), who: 'Sara Kohan · Control Room', text: 'Nueva entrada P1: Llamada anónima con amenaza de bomba en la escuela' },
    { id: id(), ts: m(48), who: 'Daniel Szpilman · Dirección PEC', text: 'Decisión: Evacuación total del edificio hacia la plaza' },
    { id: id(), ts: m(45), who: 'Ariel Benítez · Seguridad', text: 'Nueva entrada P1: Evacuación completa: 312 alumnos y 41 adultos en la plaza' },
    { id: id(), ts: m(29), who: 'Daniel Szpilman · Dirección PEC', text: 'Decisión: Vocero único: Ruth Goldberg' },
    { id: id(), ts: m(22), who: 'Sara Kohan · Control Room', text: 'Verificación → Falso / rumor: Publicación en redes afirma que hay heridos' }
  ];
  const P = [
    ['Daniel Szpilman', 'direccion', 'sala', 'sitio', '', 'Director del PEC', true], ['Paula Rubinstein', 'direccion', 'sala', 'sitio', '', 'Presidenta de la comunidad', true],
    ['Gabriel Toker', 'direccion', 'sala', 'sitio', '', 'Director ejecutivo', true], ['Dra. Laura Edelstein', 'direccion', 'sala', 'camino', '', 'Asesora jurídica', true],
    ['Sara Kohan', 'control', 'sala', 'sitio'], ['Nicolás Feld', 'control', 'sala', 'sitio'], ['Débora Lerner', 'control', 'sala', 'ocupado'],
    ['Ariel Benítez', 'seguridad', 'campo', 'sitio', 'Perímetro, puerta principal', 'Jefe de Seguridad', true], ['Gustavo Brener', 'seguridad', 'campo', 'ocupado', 'Calle lateral'], ['Iván Kaplan', 'seguridad', 'campo', 'camino'],
    ['Dra. Miriam Lew', 'medicos', 'campo', 'ocupado', 'Puesto médico en la plaza'], ['Dr. Pablo Grinberg', 'medicos', 'campo', 'sitio', 'Puesto médico en la plaza'],
    ['Lic. Tamara Roitman', 'psicologos', 'campo', 'ocupado', 'Plaza, grupos de contención'], ['Lic. Ezequiel Sterin', 'psicologos', 'campo', 'camino'], ['Lic. Ana Berman', 'psicologos', 'sala', 'disponible'],
    ['Marcos Finkel', 'logistica', 'campo', 'sitio', 'Plaza, esquina noreste'], ['Lucas Zylberman', 'logistica', 'campo', 'disponible', 'Sede central'],
    ['Ruth Goldberg', 'comunicacion', 'sala', 'ocupado'], ['Matías Kremer', 'comunicacion', 'sala', 'sitio'],
    ['Jonathan Waisman', 'enlace', 'campo', 'sitio', 'Junto al oficial a cargo'],
    ['Rab. Eliahu Mizrahi', 'rabinato', 'campo', 'camino'], ['Rab. Shmuel Levy', 'rabinato', 'sala', 'fuera']
  ];
  const members = P.map((p, i) => ({ id: 'u' + (i + 1), name: p[0], area: p[1], team: p[2], st: p[3], stAt: m(30 - i), loc: p[4] || '', phone: '0981 555 ' + (120 + i), role: p[5] || '', mesa: !!p[6], admin: i === 0 }));
  const U = n => members.find(x => x.name === n).id;
  const msg = (min, ch, who, text, extra) => Object.assign({ id: id(), ch, ts: m(min), from: U(who), text, urgent: false, kind: 'msg', item: '' }, extra || {});
  const messages = [
    msg(53, 'general', 'Sara Kohan', 'Se activa el PEC. Sala de crisis abierta en la sede central. Confirmen la alerta desde la app.'),
    msg(44, 'campo', 'Ariel Benítez', 'Perímetro de 100 m armado. Nadie entra sin pasar por la puerta principal.', { item: items[1].id }),
    msg(38, 'campo', 'Marcos Finkel', 'Punto de reunión: plaza, esquina noreste. Agua en camino.'),
    msg(35, 'sala', 'Daniel Szpilman', 'Reunión de situación a las 9:30 en la sala.'),
    msg(27, 'campo', 'Lic. Tamara Roitman', 'Tres grupos de contención armados en la plaza. Necesitamos dos psicólogos más.'),
    msg(20, 'mesa', 'Paula Rubinstein', 'Hablé con el intendente: ofrece custodia adicional para mañana si la escuela abre.'),
    msg(9, 'mesa', 'Dra. Laura Edelstein', 'Sugiero no confirmarle a la TV si la escuela abre hasta tener el informe de la brigada.'),
    msg(25, 'a-psicologos', 'Lic. Ana Berman', 'Ezequiel sale para la plaza. Yo me quedo en la sala para las llamadas de familias.'),
    msg(12, 'campo', 'Dra. Miriam Lew', 'Dos alumnas con ansiedad, estables. Pasan con Psicólogos.', { kind: 'report', item: items[6].id }),
    msg(8, 'a-seguridad', 'Gustavo Brener', 'Revisamos los autos estacionados sobre la cuadra. Nada sospechoso.'),
    msg(5, 'campo', 'Jonathan Waisman', 'Llegó la brigada. Piden que nadie use radios ni celulares a menos de 50 m del edificio.', { urgent: true }),
    msg(4, 'a-comunicacion', 'Ruth Goldberg', 'Borrador del mensaje a padres listo para aprobar.'),
    msg(3, 'sala', 'Sara Kohan', 'Parte de situación de las 9:20 disponible en Control Room.'),
    msg(1, 'campo', 'Iván Kaplan', 'Llegando en 5 minutos por la calle lateral.')
  ];
  const ack = (who, st, min) => [U(who), { st, ts: m(min) }];
  const alerts = [
    { id: id(), ts: m(53), from: U('Sara Kohan'), type: 'activacion', target: 'todos', needAck: true, renotify: 0,
      title: 'Activación PEC: amenaza en Escuela Comunitaria Sur', text: 'Sala de crisis en la sede central. Equipos de Seguridad, Médicos, Psicólogos, Logística y Enlace: a la plaza frente a la escuela.',
      acks: Object.fromEntries([ack('Sara Kohan', 'recibido', 53), ack('Daniel Szpilman', 'sitio', 51), ack('Paula Rubinstein', 'camino', 50), ack('Gabriel Toker', 'sitio', 47), ack('Nicolás Feld', 'sitio', 50),
        ack('Débora Lerner', 'camino', 49), ack('Ariel Benítez', 'sitio', 52), ack('Gustavo Brener', 'camino', 51), ack('Iván Kaplan', 'camino', 20), ack('Dra. Miriam Lew', 'camino', 50),
        ack('Dr. Pablo Grinberg', 'camino', 47), ack('Lic. Tamara Roitman', 'camino', 49), ack('Lic. Ana Berman', 'recibido', 40), ack('Marcos Finkel', 'camino', 50),
        ack('Ruth Goldberg', 'camino', 51), ack('Jonathan Waisman', 'camino', 50), ack('Rab. Shmuel Levy', 'nodisp', 45)]) },
    { id: id(), ts: m(6), from: U('Nicolás Feld'), type: 'urgente', target: 'seguridad', needAck: true, renotify: 0,
      title: 'Posible segunda amenaza en el club del barrio norte', text: 'Sin confirmar. Seguridad: un equipo disponible para el club. Respondan en camino o no disponible.',
      acks: Object.fromEntries([ack('Ariel Benítez', 'recibido', 5)]) }
  ];
  log.push({ id: id(), ts: m(53), who: 'Sara Kohan · Control Room', text: 'Alerta de activación enviada a todo el PEC (22 personas)' });
  log.push({ id: id(), ts: m(6), who: 'Nicolás Feld · Control Room', text: 'Alerta urgente enviada a Seguridad: posible segunda amenaza en el club del barrio norte' });
  log.sort((a, b) => a.ts - b.ts);
  return { v: 2, members, messages, alerts, crisis: { active: true, title: 'Simulacro · Amenaza en Escuela Comunitaria Sur', level: 3, phase: 'resp', start: m(53) },
    areas, items, tasks, decisions, log, updatedAt: now };
};
