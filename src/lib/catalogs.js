// Catálogos del sistema. Son valores "vivos": se cargan con los valores por defecto y
// se reemplazan con lo que el administrador configura (config → catalogos, permisos, reglas…).
// Los módulos que los importan ven siempre la versión actual (live bindings de ES modules).

export const EMPRESA_DEFAULT = {
  razonSocial: 'Sieler Servicios Integrales',
  cuit: '', // completar en Configuración → Empresa
  direccion: 'San Lorenzo 3967, Rosario (S2002KQQ), Santa Fe',
  telefono: '(341) 2501798',
  email: 'contacto@sielerservicios.com',
  moneda: 'ARS',
  condicionIva: 'Responsable Inscripto',
  ingresosBrutos: '',
  inicioActividades: '',
  puntosVenta: '0001',
  stockMinimoDefault: 5,
}

export const LOGO_SIELER = './marca.svg' // símbolo de Sieler (losango con la S), en public/
export const BRANDING_DEFAULT = { nombre: 'Sieler', subtitulo: 'Servicios Integrales', color: '#0b6fa8', acento: '#29a8e0', logo: LOGO_SIELER }

// Pantalla de ingreso (portada): textos y avisos editables en Configuración → Pantalla de ingreso.
// Se puede leer sin iniciar sesión (ver política registros_portada en supabase/schema.sql).
export const PORTADA_DEFAULT = {
  antetitulo: 'SIELER',
  titulo: 'Servicios Integrales',
  texto: 'Instalaciones eléctricas, climatización, seguridad y energías renovables. Ingresá para fichar, ver tus servicios y gestionar obras y stock.',
  servicios: ['Instalaciones eléctricas', 'Climatización', 'Sistemas de seguridad', 'Energías renovables'],
  mostrarServicios: true,
  mostrarContacto: true,
  avisos: [], // { id, titulo, texto, tipo: info|importante|urgente|ok, desde, hasta, activo, enSistema }
}
export const TIPOS_AVISO = [
  { value: 'info', label: 'Información', tono: 'info' },
  { value: 'importante', label: 'Importante', tono: 'warning' },
  { value: 'urgente', label: 'Urgente', tono: 'critical' },
  { value: 'ok', label: 'Buena noticia', tono: 'good' },
]
export const avisosVigentes = (portada, hoyStr, soloSistema = false) =>
  (portada?.avisos || []).filter((a) => a.activo !== false && (a.titulo || a.texto) && (!a.desde || a.desde <= hoyStr) && (!a.hasta || a.hasta >= hoyStr) && (!soloSistema || a.enSistema))

// ---------------- Valores por defecto ----------------
const D = {
  categorias: [
    { nombre: 'Instalaciones eléctricas', sigla: 'EL', color: '#257de0', subcategorias: ['Cables y conductores', 'Tableros y protecciones', 'Puesta a tierra', 'Instrumentación'], minimo: '' },
    { nombre: 'Climatización', sigla: 'CL', color: '#00b894', subcategorias: ['Equipos SPLIT', 'Repuestos y gas refrigerante', 'Cámaras frigoríficas'], minimo: '' },
    { nombre: 'Sistemas de seguridad', sigla: 'SE', color: '#6a4ce2', subcategorias: ['CCTV', 'Alarmas', 'Control de acceso'], minimo: '' },
    { nombre: 'Energías renovables', sigla: 'ER', color: '#f47230', subcategorias: ['Paneles solares', 'Inversores', 'Estructuras de montaje'], minimo: '' },
  ],
  unidades: ['Unidad', 'Metro', 'Kilogramo', 'Litro', 'Caja', 'Rollo'],
  tiposServicio: ['Instalación eléctrica', 'Mantenimiento de climatización', 'Instalación de climatización', 'Instalación de CCTV', 'Instalación de control de acceso', 'Instalación solar', 'Mantenimiento de tablero eléctrico', 'Puesta a tierra', 'Reparación', 'Instalación de cargador eléctrico'],
  condicionesVenta: ['Contado', 'Cuenta corriente', 'Transferencia', 'Tarjeta'],
  // Estados: los marcados "sistema" tienen lógica asociada y no se pueden borrar ni renombrar
  estados: {
    proyecto: [['Planificación', 'neutral', 1], ['Aguardando materiales', 'warning', 1], ['En ejecución', 'info', 1], ['Pausado', 'warning', 1], ['Finalizado', 'good', 1], ['Cancelado', 'critical', 1]],
    servicio: [['Pendiente', 'neutral', 1], ['Programado', 'info', 1], ['Aguardando materiales', 'warning', 1], ['En ejecución', 'info', 1], ['Finalizado', 'good', 1], ['Cancelado', 'critical', 1]],
    herramienta: [['Disponible', 'good', 1], ['En uso', 'info', 1], ['En mantenimiento', 'warning', 1], ['De baja', 'critical', 1]],
    documento: [['Borrador', 'neutral', 1], ['Pendiente de firma', 'warning', 1], ['Firmado', 'good', 1], ['Vencido', 'critical', 1], ['Cancelado', 'neutral', 1]],
    comprobante: [['Borrador', 'neutral', 1], ['Emitida', 'info', 1], ['Cobrada', 'good', 1], ['Anulada', 'critical', 1]],
    cotizacion: [['Borrador', 'neutral', 1], ['Enviada', 'info', 1], ['Aceptada', 'good', 1], ['Rechazada', 'critical', 1], ['Vencida', 'warning', 1]],
    recibo: [['Pendiente de firma', 'warning', 1], ['Firmado', 'good', 1], ['Cancelado', 'critical', 1]],
  },
  roles: [
    { nombre: 'Administrador', desc: 'Acceso completo al sistema.', sistema: true },
    { nombre: 'Gestor', desc: 'Gestiona proyectos y servicios, aprueba solicitudes, clientes, facturación y contratos.' },
    { nombre: 'Responsable de inventario', desc: 'Materiales, entradas, salidas, reservas, inventario físico y proveedores.' },
    { nombre: 'Técnico', desc: 'Sus servicios y proyectos: registra el trabajo con fotos y firma, pide materiales.' },
  ],
}

// Permisos que se pueden asignar a cada rol
export const PERMISOS = [
  { grupo: 'Operación', items: [
    ['operacion.todos', 'Ver todos los servicios y proyectos', 'Sin este permiso, la persona solo ve lo que tiene asignado.'],
    ['proyectos', 'Crear y editar proyectos'],
    ['servicios', 'Crear, editar, asignar y cancelar servicios'],
    ['servicios.ejecutar', 'Ejecutar servicios asignados', 'Iniciar, cargar fotos y materiales, firma del cliente y finalizar.'],
    ['solicitar', 'Pedir materiales'],
    ['solicitudes.aprobar', 'Aprobar, rechazar y entregar pedidos de materiales'],
    ['patrimonio', 'Administrar herramientas y préstamos'],
  ] },
  { grupo: 'Inventario', items: [
    ['materiales', 'Dar de alta y editar materiales'],
    ['inventario.movimientos', 'Registrar entradas, salidas y ajustes'],
    ['salidas.propias', 'Registrar salidas en sus propios servicios'],
    ['reservas', 'Reservar material'],
    ['inventario.fisico', 'Hacer inventario físico'],
  ] },
  { grupo: 'Comercial', items: [
    ['clientes', 'Ver y editar clientes'],
    ['cotizaciones', 'Hacer cotizaciones para clientes'],
    ['facturacion', 'Ver y registrar facturación'],
    ['contratos', 'Contratos y documentos'],
    ['proveedores', 'Ver y editar proveedores'],
    ['datos.comerciales', 'Ver montos y costos', 'Costos de materiales, presupuestos y facturado en proyectos y dashboards.'],
  ] },
  { grupo: 'Personal', items: [
    ['asistencia', 'Ver y corregir la asistencia del equipo', 'Jornadas, horas trabajadas, horas extra y corrección de fichajes. Fichar la propia entrada y salida lo puede hacer cualquier usuario.'],
    ['recibos', 'Emitir y anular recibos de sueldo', 'Ver y firmar el propio recibo lo puede hacer cualquier usuario.'],
  ] },
  { grupo: 'Seguimiento', items: [
    ['dashboards', 'Crear dashboards'],
    ['auditoria', 'Ver la auditoría'],
    ['informes', 'Ver informes'],
  ] },
  { grupo: 'Administración', items: [
    ['usuarios', 'Administrar usuarios'],
    ['configuracion', 'Cambiar la configuración'],
  ] },
]
export const TODOS_PERMISOS = PERMISOS.flatMap((g) => g.items.map((i) => i[0]))
const PERMISOS_DEFAULT = {
  Gestor: ['operacion.todos', 'proyectos', 'servicios', 'servicios.ejecutar', 'solicitar', 'solicitudes.aprobar', 'patrimonio', 'materiales', 'inventario.movimientos', 'reservas', 'clientes', 'cotizaciones', 'facturacion', 'contratos', 'proveedores', 'datos.comerciales', 'dashboards', 'auditoria', 'informes', 'asistencia'],
  'Responsable de inventario': ['operacion.todos', 'solicitar', 'solicitudes.aprobar', 'patrimonio', 'materiales', 'inventario.movimientos', 'salidas.propias', 'reservas', 'inventario.fisico', 'proveedores', 'dashboards'],
  Técnico: ['servicios.ejecutar', 'solicitar', 'salidas.propias', 'dashboards'],
}

export const REGLAS_DEFAULT = {
  autoAprobarHasta: 0, // valor en moneda; 0 = nunca
  entregaRequiereAprobacion: false,
  firmaObligatoria: false,
  fotosMinimas: 0,
  permitirSalidaSinStock: false,
  documentosVencenSolos: true,
  // Fichaje
  jornadaHoras: 8, // horas por jornada para calcular extras y faltantes; 0 = no calcular
  fichajeUbicacionObligatoria: false,
  fichajeFotoObligatoria: false,
  // Tolerancia de llegada tarde (para el aviso en Fichaje y Recibos de sueldo)
  toleranciaLlegada: 0, // minutos acumulados en el período permitidos sin aviso; 0 = sin tolerancia
  toleranciaPeriodo: 'Mensual', // 'Mensual' | 'Quincenal'
}
export const PERIODOS_TOLERANCIA = ['Mensual', 'Quincenal']
export const NOTIF_DEFAULT = {
  stockBajo: true, umbralAtencion: 50, // % por encima del mínimo para "Atención"
  prestamosVencidos: true, diasAvisoPrestamo: 1,
  solicitudesPendientes: true, firmasPendientes: true,
  proyectosAtrasados: true, serviciosSinAsignar: true,
}

// ---------------- Valores vivos ----------------
export let CATEGORIAS = D.categorias
export let UNIDADES = D.unidades
export let TIPOS_SERVICIO = D.tiposServicio
export let CONDICIONES_VENTA = D.condicionesVenta
export let ESTADOS = mapEstados(D.estados)
export let ESTADOS_PROYECTO, ESTADOS_SERVICIO, ESTADOS_HERRAMIENTA, ESTADOS_DOCUMENTO, ESTADOS_COMPROBANTE, ESTADOS_COTIZACION, ESTADOS_RECIBO
export let ROLES_INFO = D.roles
export let ROLES = D.roles.map((r) => r.nombre)
export let ROLES_DESC = Object.fromEntries(D.roles.map((r) => [r.nombre, r.desc]))
export let PERMISOS_ROL = PERMISOS_DEFAULT
export let REGLAS = REGLAS_DEFAULT
export let NOTIF = NOTIF_DEFAULT
export const ESTADOS_SOLICITUD = ['Pendiente', 'Aprobada', 'Rechazada', 'Entregada']

// Tono de badge por estado (se completa con los estados configurados)
const TONO_BASE = {
  Aprobada: 'good', Rechazada: 'critical', Entregada: 'info', Pendiente: 'neutral',
  Activo: 'good', Inactivo: 'neutral', Activa: 'info', Consumida: 'good', Liberada: 'neutral',
  Agotado: 'critical', Crítico: 'critical', Atención: 'warning', Normal: 'good',
}
export let TONO = { ...TONO_BASE }

function mapEstados(e) {
  const out = {}
  for (const [k, lista] of Object.entries(e)) out[k] = lista.map((x) => (Array.isArray(x) ? { nombre: x[0], tono: x[1], sistema: !!x[2] } : x))
  return out
}

export function defaultsCatalogos() {
  return JSON.parse(JSON.stringify({ categorias: D.categorias, unidades: D.unidades, tiposServicio: D.tiposServicio, condicionesVenta: D.condicionesVenta, estados: mapEstados(D.estados), roles: D.roles }))
}
export const defaultsPermisos = () => JSON.parse(JSON.stringify(PERMISOS_DEFAULT))

// Mezcla los estados configurados con los del sistema (estos nunca se pierden)
function unirEstados(conf) {
  const base = mapEstados(D.estados)
  const out = {}
  for (const k of Object.keys(base)) {
    const c = conf?.[k]
    if (!Array.isArray(c)) { out[k] = base[k]; continue }
    const lista = c.map((x) => ({ ...x, sistema: base[k].some((b) => b.nombre === x.nombre) }))
    for (const b of base[k]) if (!lista.some((x) => x.nombre === b.nombre)) lista.push(b)
    out[k] = lista
  }
  return out
}

export function aplicarConfig({ catalogos = {}, permisos = {}, reglas = {}, notificaciones = {} } = {}) {
  CATEGORIAS = catalogos.categorias?.length ? catalogos.categorias : D.categorias
  UNIDADES = catalogos.unidades?.length ? catalogos.unidades : D.unidades
  TIPOS_SERVICIO = catalogos.tiposServicio?.length ? catalogos.tiposServicio : D.tiposServicio
  CONDICIONES_VENTA = catalogos.condicionesVenta?.length ? catalogos.condicionesVenta : D.condicionesVenta
  ESTADOS = unirEstados(catalogos.estados)
  ESTADOS_PROYECTO = ESTADOS.proyecto.map((x) => x.nombre)
  ESTADOS_SERVICIO = ESTADOS.servicio.map((x) => x.nombre)
  ESTADOS_HERRAMIENTA = ESTADOS.herramienta.map((x) => x.nombre)
  ESTADOS_DOCUMENTO = ESTADOS.documento.map((x) => x.nombre)
  ESTADOS_COMPROBANTE = ESTADOS.comprobante.map((x) => x.nombre)
  ESTADOS_COTIZACION = ESTADOS.cotizacion.map((x) => x.nombre)
  ESTADOS_RECIBO = ESTADOS.recibo.map((x) => x.nombre)
  const roles = catalogos.roles?.length ? catalogos.roles : D.roles
  ROLES_INFO = roles.some((r) => r.nombre === 'Administrador') ? roles : [D.roles[0], ...roles]
  ROLES = ROLES_INFO.map((r) => r.nombre)
  ROLES_DESC = Object.fromEntries(ROLES_INFO.map((r) => [r.nombre, r.desc]))
  const p = { ...PERMISOS_DEFAULT }
  for (const [k, v] of Object.entries(permisos || {})) if (Array.isArray(v)) p[k] = v
  PERMISOS_ROL = p
  REGLAS = { ...REGLAS_DEFAULT, ...reglas }
  NOTIF = { ...NOTIF_DEFAULT, ...notificaciones }
  TONO = { ...TONO_BASE }
  for (const lista of Object.values(ESTADOS)) for (const e of lista) TONO[e.nombre] ??= e.tono
  // los estados de proyecto/servicio mandan sobre los genéricos
  for (const k of ['proyecto', 'servicio']) for (const e of ESTADOS[k]) TONO[e.nombre] = e.tono
}
aplicarConfig()

// ---------------- Catálogos fijos ----------------
export const TIPOS_DOCUMENTO = {
  'Contrato de servicio': { desc: 'Acuerdo formal con un cliente para un trabajo: alcance, monto, condiciones de pago y vigencia.', partes: ['Cliente', 'Representante de Sieler'] },
  'Documento de personal': { desc: 'Documentos internos para técnicos y empleados: entrega de herramienta, confidencialidad o alta de personal.', partes: ['Empleado / Técnico', 'Representante de Sieler'] },
  'Acta de conformidad de servicio': { desc: 'Conformidad del cliente sobre un servicio ya realizado, con sus observaciones.', partes: ['Cliente', 'Técnico responsable'] },
}
export const SUBTIPOS_PERSONAL = ['Acta de entrega de herramienta', 'Acuerdo de confidencialidad', 'Alta de personal']
export const CONDICIONES_IVA = ['Responsable Inscripto', 'Monotributo', 'Exento', 'Consumidor Final', 'Cliente del Exterior']
export const TIPOS_PERSONA = ['Persona jurídica', 'Persona física']
export const LETRAS = ['A', 'B', 'C', 'E']
export const TIPOS_COMPROBANTE = ['Factura', 'Nota de Crédito', 'Nota de Débito']
export const ALICUOTAS = [{ v: 21, l: '21%' }, { v: 10.5, l: '10,5%' }, { v: 27, l: '27%' }, { v: 0, l: 'Exento / no gravado' }]
export const ESTADOS_PROYECTO_ABIERTOS = (lista = ESTADOS_PROYECTO) => lista.filter((e) => !['Finalizado', 'Cancelado'].includes(e))
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
export const PROVINCIAS = ['Buenos Aires', 'CABA', 'Catamarca', 'Chaco', 'Chubut', 'Córdoba', 'Corrientes', 'Entre Ríos', 'Formosa', 'Jujuy', 'La Pampa', 'La Rioja', 'Mendoza', 'Misiones', 'Neuquén', 'Río Negro', 'Salta', 'San Juan', 'San Luis', 'Santa Cruz', 'Santa Fe', 'Santiago del Estero', 'Tierra del Fuego', 'Tucumán']
