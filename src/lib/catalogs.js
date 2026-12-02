// Catálogos del sistema (heredados de la versión 1)

export const EMPRESA_DEFAULT = {
  razonSocial: 'Sieler Servicios Integrales',
  cuit: '30-71234567-8',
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

export const CATEGORIAS = [
  { nombre: 'Instalaciones eléctricas', sigla: 'EL', color: '#2a78d6', subcategorias: ['Cables y conductores', 'Tableros y protecciones', 'Puesta a tierra', 'Instrumentación'] },
  { nombre: 'Climatización', sigla: 'CL', color: '#1a9e9e', subcategorias: ['Equipos SPLIT', 'Repuestos y gas refrigerante', 'Cámaras frigoríficas'] },
  { nombre: 'Sistemas de seguridad', sigla: 'SE', color: '#6b5bd2', subcategorias: ['CCTV', 'Alarmas', 'Control de acceso'] },
  { nombre: 'Energías renovables', sigla: 'ER', color: '#eb6834', subcategorias: ['Paneles solares', 'Inversores', 'Estructuras de montaje'] },
]

export const UNIDADES = ['Unidad', 'Metro', 'Kilogramo', 'Litro', 'Caja', 'Rollo']

export const ROLES = ['Administrador', 'Gestor', 'Responsable de inventario', 'Técnico']
export const ROLES_DESC = {
  Administrador: 'Acceso completo: inventario, operación, comercial, usuarios, auditoría y configuración.',
  Gestor: 'Gestiona proyectos y servicios, aprueba solicitudes de materiales, clientes, facturación y contratos.',
  'Responsable de inventario': 'Administra materiales, entradas, salidas, reservas, inventario físico y proveedores.',
  Técnico: 'Ve sus servicios y proyectos, registra el trabajo con fotos y firma del cliente, solicita materiales.',
}

export const ESTADOS_PROYECTO = ['Planificación', 'Aguardando materiales', 'En ejecución', 'Pausado', 'Finalizado', 'Cancelado']
export const ESTADOS_SERVICIO = ['Pendiente', 'Programado', 'Aguardando materiales', 'En ejecución', 'Finalizado', 'Cancelado']
export const TIPOS_SERVICIO = ['Instalación eléctrica', 'Mantenimiento de climatización', 'Instalación de climatización', 'Instalación de CCTV', 'Instalación de control de acceso', 'Instalación solar', 'Mantenimiento de tablero eléctrico', 'Puesta a tierra', 'Reparación', 'Instalación de cargador eléctrico']
export const ESTADOS_HERRAMIENTA = ['Disponible', 'En uso', 'En mantenimiento', 'De baja']
export const ESTADOS_SOLICITUD = ['Pendiente', 'Aprobada', 'Rechazada', 'Entregada']
export const ESTADOS_DOCUMENTO = ['Borrador', 'Pendiente de firma', 'Firmado', 'Vencido', 'Cancelado']
export const TIPOS_DOCUMENTO = {
  'Contrato de servicio': {
    desc: 'Acuerdo formal con un cliente para un trabajo: alcance, monto, condiciones de pago y vigencia.',
    partes: ['Cliente', 'Representante de Sieler'],
  },
  'Documento de personal': {
    desc: 'Documentos internos para técnicos y empleados: entrega de herramienta, confidencialidad o alta de personal.',
    partes: ['Empleado / Técnico', 'Representante de Sieler'],
  },
  'Acta de conformidad de servicio': {
    desc: 'Conformidad del cliente sobre un servicio ya realizado, con sus observaciones.',
    partes: ['Cliente', 'Técnico responsable'],
  },
}
export const SUBTIPOS_PERSONAL = ['Acta de entrega de herramienta', 'Acuerdo de confidencialidad', 'Alta de personal']

export const CONDICIONES_IVA = ['Responsable Inscripto', 'Monotributo', 'Exento', 'Consumidor Final', 'Cliente del Exterior']
export const TIPOS_PERSONA = ['Persona jurídica', 'Persona física']
export const LETRAS = ['A', 'B', 'C', 'E']
export const TIPOS_COMPROBANTE = ['Factura', 'Nota de Crédito', 'Nota de Débito']
export const ALICUOTAS = [{ v: 21, l: '21%' }, { v: 10.5, l: '10,5%' }, { v: 27, l: '27%' }, { v: 0, l: 'Exento / no gravado' }]
export const CONDICIONES_VENTA = ['Contado', 'Cuenta corriente', 'Transferencia', 'Tarjeta']
export const ESTADOS_COMPROBANTE = ['Borrador', 'Emitida', 'Cobrada', 'Anulada']
export const PROVINCIAS = ['Buenos Aires', 'CABA', 'Catamarca', 'Chaco', 'Chubut', 'Córdoba', 'Corrientes', 'Entre Ríos', 'Formosa', 'Jujuy', 'La Pampa', 'La Rioja', 'Mendoza', 'Misiones', 'Neuquén', 'Río Negro', 'Salta', 'San Juan', 'San Luis', 'Santa Cruz', 'Santa Fe', 'Santiago del Estero', 'Tierra del Fuego', 'Tucumán']

// Tono de badge por estado
export const TONO = {
  Planificación: 'neutral', 'Aguardando materiales': 'warning', 'En ejecución': 'info', Pausado: 'warning', Finalizado: 'good', Cancelado: 'critical',
  Pendiente: 'neutral', Programado: 'info',
  Disponible: 'good', 'En uso': 'info', 'En mantenimiento': 'warning', 'De baja': 'critical',
  Aprobada: 'good', Rechazada: 'critical', Entregada: 'info',
  Borrador: 'neutral', 'Pendiente de firma': 'warning', Firmado: 'good', Vencido: 'critical',
  Emitida: 'info', Cobrada: 'good', Anulada: 'critical',
  Activo: 'good', Inactivo: 'neutral', Activa: 'info', Consumida: 'good', Liberada: 'neutral',
  Agotado: 'critical', Crítico: 'critical', Atención: 'warning', Normal: 'good',
}
