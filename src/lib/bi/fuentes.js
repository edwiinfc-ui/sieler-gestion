// Fuentes de datos para los dashboards: tablas del sistema "aplanadas" con nombres legibles,
// más fuentes personalizadas (mezcla de tablas + campos calculados + filtros).
import { conStock, nombre, puede } from '../domain'
import { compilar, evaluar } from './formula'
import { aplicarFiltros } from './consulta'
import { hoy } from '../utils'
import { jornadas } from '../fichaje'

const COMERCIAL = 'datos.comerciales'
const nom = (lista, id, campo = 'nombre') => (id ? lista.find((x) => x.id === id)?.[campo] ?? '' : '')
const signo = (c) => (c.tipo === 'Nota de Crédito' ? -1 : 1)
const horas = (a, b) => (a && b ? Math.round(((new Date(b) - new Date(a)) / 3600000) * 100) / 100 : null)
const dias = (a, b) => (a && b ? Math.round((new Date(b) - new Date(a)) / 86400000) : null)

// tipo: texto | numero | moneda | fecha | booleano
const F = (label, tipo = 'texto', get) => ({ label, tipo, get })

export const BASES = {
  servicios: {
    nombre: 'Servicios', desc: 'Un registro por servicio técnico.',
    campos: [
      F('Código', 'texto', (s) => s.codigo), F('Tipo', 'texto', (s) => s.tipo), F('Estado', 'texto', (s) => s.estado),
      F('Cliente', 'texto', (s, d) => nom(d.clientes, s.clienteId)), F('Proyecto', 'texto', (s, d) => nom(d.proyectos, s.proyectoId)),
      F('Código proyecto', 'texto', (s, d) => nom(d.proyectos, s.proyectoId, 'codigo')), F('Técnico', 'texto', (s, d) => nom(d.usuarios, s.tecnicoId)),
      F('Fecha', 'fecha', (s) => s.fecha), F('Hora', 'texto', (s) => s.hora), F('Dirección', 'texto', (s) => s.direccion),
      F('Inicio', 'fecha', (s) => s.inicio?.slice(0, 10)), F('Fin', 'fecha', (s) => s.fin?.slice(0, 10)),
      F('Duración (h)', 'numero', (s) => horas(s.inicio, s.fin)), F('Cantidad de fotos', 'numero', (s) => (s.fotos || []).length),
      F('Firmado', 'booleano', (s) => !!s.firma), F('Conformidad', 'texto', (s) => s.firma?.conformidad || ''),
    ],
    filas: (d) => d.servicios,
  },
  proyectos: {
    nombre: 'Proyectos', desc: 'Un registro por proyecto, con costo y facturación.',
    campos: [
      F('Código', 'texto', (p) => p.codigo), F('Proyecto', 'texto', (p) => p.nombre), F('Cliente', 'texto', (p, d) => nom(d.clientes, p.clienteId)),
      F('Responsable', 'texto', (p, d) => nom(d.usuarios, p.responsableId)), F('Estado', 'texto', (p) => p.estado),
      F('Fecha de inicio', 'fecha', (p) => p.fechaInicio), F('Fin previsto', 'fecha', (p) => p.fechaPrevista), F('Fin real', 'fecha', (p) => p.fechaReal),
      F('Presupuesto', 'moneda', (p) => Number(p.presupuesto || 0)),
      F('Costo de materiales', 'moneda', (p, d) => d.movimientos.filter((m) => m.proyectoId === p.id).reduce((a, m) => { const v = Number(d.materiales.find((x) => x.id === m.materialId)?.valorUnitario || 0) * Number(m.cantidad); return a + (m.tipo === 'Salida' ? v : m.tipo === 'Devolución' ? -v : 0) }, 0)),
      F('Facturado', 'moneda', (p, d) => d.comprobantes.filter((c) => c.proyectoId === p.id && c.estado !== 'Anulada' && c.estado !== 'Borrador').reduce((a, c) => a + signo(c) * Number(c.importeTotal || 0), 0)),
      F('Servicios', 'numero', (p, d) => d.servicios.filter((s) => s.proyectoId === p.id).length),
      F('Días de atraso', 'numero', (p) => (p.fechaPrevista && !['Finalizado', 'Cancelado'].includes(p.estado) ? Math.max(0, dias(p.fechaPrevista, hoy())) : 0)),
    ],
    filas: (d) => d.proyectos,
  },
  materiales: {
    nombre: 'Materiales (stock)', desc: 'Un registro por material con su stock actual.',
    campos: [
      F('Código', 'texto', (m) => m.codigo), F('Material', 'texto', (m) => m.nombre), F('Categoría', 'texto', (m) => m.categoria), F('Subcategoría', 'texto', (m) => m.subcategoria),
      F('Unidad', 'texto', (m) => m.unidad), F('Marca', 'texto', (m) => m.marca), F('Proveedor', 'texto', (m, d) => nom(d.proveedores, m.proveedorId)), F('Ubicación', 'texto', (m) => m.ubicacion),
      F('Existencia física', 'numero', (m) => m.fisico), F('Reservado', 'numero', (m) => m.reservado), F('Disponible', 'numero', (m) => m.disponible),
      F('Existencia mínima', 'numero', (m) => Number(m.existenciaMinima || 0)), F('Valor unitario', 'moneda', (m) => Number(m.valorUnitario || 0)),
      F('Valor en stock', 'moneda', (m) => m.valor), F('Nivel de stock', 'texto', (m) => m.nivel), F('Activo', 'booleano', (m) => m.activo !== false),
    ],
    filas: (d) => conStock(d),
  },
  movimientos: {
    nombre: 'Movimientos de inventario', desc: 'Entradas, salidas, devoluciones y ajustes.',
    campos: [
      F('Fecha', 'fecha', (m) => m.fecha), F('Tipo', 'texto', (m) => m.tipo), F('Material', 'texto', (m, d) => nom(d.materiales, m.materialId)),
      F('Categoría', 'texto', (m, d) => nom(d.materiales, m.materialId, 'categoria')), F('Cantidad', 'numero', (m) => Number(m.cantidad || 0)),
      F('Valor', 'moneda', (m, d) => Number(m.cantidad || 0) * Number(d.materiales.find((x) => x.id === m.materialId)?.valorUnitario || 0)),
      F('Proveedor', 'texto', (m, d) => nom(d.proveedores, m.proveedorId)), F('Proyecto', 'texto', (m, d) => nom(d.proyectos, m.proyectoId)),
      F('Código proyecto', 'texto', (m, d) => nom(d.proyectos, m.proyectoId, 'codigo')), F('Servicio', 'texto', (m, d) => nom(d.servicios, m.servicioId, 'codigo')),
      F('Registrado por', 'texto', (m, d) => nom(d.usuarios, m.creadoPor)), F('Motivo', 'texto', (m) => m.motivo),
    ],
    filas: (d) => d.movimientos,
  },
  comprobantes: {
    nombre: 'Facturación', desc: 'Comprobantes de venta (notas de crédito en negativo).', perm: COMERCIAL,
    campos: [
      F('Fecha de emisión', 'fecha', (c) => c.fechaEmision), F('Tipo', 'texto', (c) => c.tipo), F('Letra', 'texto', (c) => c.letra),
      F('Número', 'texto', (c) => `${String(c.puntoVenta).padStart(4, '0')}-${String(c.numero).padStart(8, '0')}`),
      F('Cliente', 'texto', (c, d) => nom(d.clientes, c.clienteId)), F('Condición IVA del cliente', 'texto', (c, d) => nom(d.clientes, c.clienteId, 'condicionIva')),
      F('Condición de venta', 'texto', (c) => c.condicionVenta), F('Proyecto', 'texto', (c, d) => nom(d.proyectos, c.proyectoId)),
      F('Código proyecto', 'texto', (c, d) => nom(d.proyectos, c.proyectoId, 'codigo')), F('Servicio', 'texto', (c, d) => nom(d.servicios, c.servicioId, 'codigo')),
      F('Importe neto', 'moneda', (c) => (c.estado === 'Anulada' ? 0 : signo(c) * Number(c.importeNeto || 0))),
      F('IVA', 'moneda', (c) => (c.estado === 'Anulada' ? 0 : signo(c) * Number(c.importeIva || 0))),
      F('Importe total', 'moneda', (c) => (c.estado === 'Anulada' ? 0 : signo(c) * Number(c.importeTotal || 0))),
      F('Estado', 'texto', (c) => c.estado), F('Cobrada', 'booleano', (c) => c.estado === 'Cobrada'),
    ],
    filas: (d) => d.comprobantes,
  },
  cotizaciones: {
    nombre: 'Cotizaciones', desc: 'Un registro por cotización.', perm: COMERCIAL,
    campos: [
      F('Número', 'texto', (c) => c.codigo), F('Título', 'texto', (c) => c.titulo), F('Cliente', 'texto', (c, d) => nom(d.clientes, c.clienteId)),
      F('Fecha', 'fecha', (c) => c.fecha), F('Estado', 'texto', (c) => c.estado), F('Total', 'moneda', (c) => Number(c.total || 0)),
      F('Ítems', 'numero', (c) => (c.items || []).length), F('Aceptada', 'booleano', (c) => c.estado === 'Aceptada'), F('Con contrato', 'booleano', (c) => !!c.contratoId),
    ],
    filas: (d) => d.cotizaciones,
  },
  clientes: {
    nombre: 'Clientes', desc: 'Un registro por cliente.', perm: COMERCIAL,
    campos: [F('Código', 'texto', (c) => c.codigo), F('Cliente', 'texto', (c) => c.nombre), F('CUIT', 'texto', (c) => c.cuit), F('Tipo', 'texto', (c) => c.tipoPersona), F('Condición IVA', 'texto', (c) => c.condicionIva), F('Localidad', 'texto', (c) => c.localidad), F('Provincia', 'texto', (c) => c.provincia), F('Activo', 'booleano', (c) => c.activo !== false)],
    filas: (d) => d.clientes,
  },
  herramientas: {
    nombre: 'Herramientas', desc: 'Patrimonio: un registro por herramienta.',
    campos: [F('Código', 'texto', (h) => h.codigoPatrimonial), F('Herramienta', 'texto', (h) => h.nombre), F('Categoría', 'texto', (h) => h.categoria), F('Estado', 'texto', (h) => h.estado), F('En poder de', 'texto', (h, d) => (h.responsableId ? nom(d.usuarios, h.responsableId) : 'Depósito')), F('Valor', 'moneda', (h) => Number(h.valor || 0)), F('Fecha de adquisición', 'fecha', (h) => h.fechaAdquisicion)],
    filas: (d) => d.herramientas,
  },
  prestamos: {
    nombre: 'Préstamos de herramientas', desc: 'Un registro por préstamo.',
    campos: [F('Herramienta', 'texto', (p, d) => nom(d.herramientas, p.herramientaId)), F('Responsable', 'texto', (p, d) => nom(d.usuarios, p.responsableId)), F('Entrega', 'fecha', (p) => p.fechaEntrega), F('Devolución prevista', 'fecha', (p) => p.fechaDevolucionPrevista), F('Devolución real', 'fecha', (p) => p.fechaDevolucionReal), F('Estado', 'texto', (p) => (p.fechaDevolucionReal ? p.estadoDevolucion : p.fechaDevolucionPrevista < hoy() ? 'Vencido' : 'En curso')), F('Días de atraso', 'numero', (p) => (!p.fechaDevolucionReal && p.fechaDevolucionPrevista < hoy() ? dias(p.fechaDevolucionPrevista, hoy()) : 0))],
    filas: (d) => d.prestamos,
  },
  solicitudes: {
    nombre: 'Solicitudes de materiales', desc: 'Un registro por material pedido.',
    campos: [F('Código', 'texto', (s) => s.codigo), F('Fecha', 'fecha', (s) => s.fecha), F('Solicitante', 'texto', (s, d) => nom(d.usuarios, s.solicitanteId)), F('Estado', 'texto', (s) => s.estado), F('Material', 'texto', (s, d) => nom(d.materiales, s._item.materialId)), F('Cantidad', 'numero', (s) => Number(s._item.cantidad || 0)), F('Servicio', 'texto', (s, d) => nom(d.servicios, s.servicioId, 'codigo')), F('Proyecto', 'texto', (s, d) => nom(d.proyectos, s.proyectoId))],
    filas: (d) => d.solicitudes.flatMap((s) => (s.items || []).map((it, i) => ({ ...s, id: s.id + '-' + i, _item: it }))),
  },
  documentos: {
    nombre: 'Contratos y documentos', desc: 'Un registro por documento.', perm: COMERCIAL,
    campos: [F('Código', 'texto', (x) => x.codigo), F('Título', 'texto', (x) => x.titulo), F('Tipo', 'texto', (x) => x.subTipo || x.tipo), F('Estado', 'texto', (x) => x.estado), F('Cliente', 'texto', (x, d) => nom(d.clientes, x.clienteId)), F('Monto', 'moneda', (x) => Number(x.monto || 0)), F('Vigencia hasta', 'fecha', (x) => x.vigenciaHasta), F('Firmas', 'numero', (x) => (x.partes || []).filter((p) => p.firma).length)],
    filas: (d) => d.documentos,
  },
  jornadas: {
    nombre: 'Asistencia (jornadas)', desc: 'Un registro por persona y día fichado.', perm: 'asistencia',
    campos: [F('Persona', 'texto', (j, d) => nom(d.usuarios, j.usuarioId)), F('Rol', 'texto', (j, d) => nom(d.usuarios, j.usuarioId, 'rol')), F('Fecha', 'fecha', (j) => j.fecha),
      F('Horas trabajadas', 'numero', (j) => Math.round((j.trabajado / 60) * 100) / 100), F('Horas de pausa', 'numero', (j) => Math.round((j.pausa / 60) * 100) / 100),
      F('Horas extra', 'numero', (j) => Math.round((j.extra / 60) * 100) / 100), F('Horas faltantes', 'numero', (j) => Math.round((j.faltante / 60) * 100) / 100),
      F('Con problemas', 'booleano', (j) => j.incidencias.length > 0), F('Corregida', 'booleano', (j) => j.corregida), F('Problema', 'texto', (j) => j.incidencias.join(', '))],
    filas: (d) => jornadas(d),
  },
  usuarios: {
    nombre: 'Usuarios', desc: 'Equipo de trabajo.',
    campos: [F('Nombre', 'texto', (u) => u.nombre), F('Rol', 'texto', (u) => u.rol), F('Activo', 'booleano', (u) => !!u.activo), F('Fecha de ingreso', 'fecha', (u) => u.fechaIngreso)],
    filas: (d) => d.usuarios,
  },
}

export const puedeVerBase = (usuario, baseId) => { const b = BASES[baseId]; return !!b && (!b.perm || puede(usuario, b.perm)) }

// Lista de fuentes disponibles para el usuario: base + personalizadas
export function listarFuentes(data, usuario) {
  const base = Object.entries(BASES).filter(([id]) => puedeVerBase(usuario, id)).map(([id, b]) => ({ id: 'base:' + id, nombre: b.nombre, desc: b.desc, base: id, sistema: true }))
  const pers = data.fuentes_datos.filter((f) => puedeVerFuente(f, usuario)).map((f) => ({ ...f, sistema: false }))
  return [...base, ...pers]
}

export function puedeVerFuente(f, usuario) {
  if (!f) return false
  if (f.id?.startsWith?.('base:')) return puedeVerBase(usuario, f.id.slice(5))
  return [f.base, ...(f.uniones || []).map((u) => u.fuente)].every((b) => puedeVerBase(usuario, b))
}

export function obtenerFuente(data, id) {
  if (!id) return null
  if (id.startsWith('base:')) { const b = BASES[id.slice(5)]; return b ? { id, nombre: b.nombre, base: id.slice(5), uniones: [], calculados: [], filtros: [], sistema: true } : null }
  return data.fuentes_datos.find((f) => f.id === id) || null
}

const filasBase = (data, baseId) => {
  const b = BASES[baseId]
  return b.filas(data).map((r) => { const o = {}; for (const c of b.campos) { try { o[c.label] = c.get(r, data) } catch { o[c.label] = null } } return o })
}

// Campos (con tipo) que expone una fuente, incluidos los de las uniones y los calculados
export function camposDe(data, fuente) {
  if (!fuente) return []
  const out = BASES[fuente.base].campos.map((c) => ({ id: c.label, label: c.label, tipo: c.tipo }))
  for (const u of fuente.uniones || []) {
    const b = BASES[u.fuente]
    if (!b) continue
    const pref = u.prefijo || b.nombre
    for (const c of b.campos) if (c.label !== u.claveRemota) out.push({ id: `${pref} · ${c.label}`, label: `${pref} · ${c.label}`, tipo: c.tipo })
  }
  for (const c of fuente.calculados || []) out.push({ id: c.nombre, label: c.nombre, tipo: c.tipo || 'numero', calculado: true })
  return out
}

// Ejecuta la fuente: filas de la tabla base + uniones (izquierda) + calculados + filtros
const cache = new WeakMap()
export function ejecutarFuente(data, fuente) {
  if (!fuente || !BASES[fuente.base]) return { filas: [], error: 'Fuente no encontrada' }
  let porData = cache.get(data)
  if (!porData) { porData = new Map(); cache.set(data, porData) }
  const clave = JSON.stringify([fuente.base, fuente.uniones, fuente.calculados, fuente.filtros])
  if (porData.has(clave)) return porData.get(clave)
  let res
  try {
    let filas = filasBase(data, fuente.base)
    for (const u of fuente.uniones || []) {
      const b = BASES[u.fuente]
      if (!b) continue
      const pref = u.prefijo || b.nombre
      const idx = new Map()
      for (const r of filasBase(data, u.fuente)) { const k = String(r[u.claveRemota] ?? '').toLowerCase(); if (k && !idx.has(k)) idx.set(k, r) }
      filas = filas.map((r) => {
        const m = idx.get(String(r[u.claveLocal] ?? '').toLowerCase())
        const o = { ...r }
        for (const c of b.campos) if (c.label !== u.claveRemota) o[`${pref} · ${c.label}`] = m ? m[c.label] : null
        return o
      })
    }
    const errores = []
    for (const c of fuente.calculados || []) {
      try {
        const { ast } = compilar(c.formula)
        filas = filas.map((r) => { let v; try { v = evaluar(ast, r) } catch { v = null } return { ...r, [c.nombre]: v } })
      } catch (e) { errores.push(`${c.nombre}: ${e.message}`) }
    }
    filas = aplicarFiltros(filas, fuente.filtros || [])
    res = { filas, error: errores.join(' · ') }
  } catch (e) {
    res = { filas: [], error: e.message }
  }
  porData.set(clave, res)
  return res
}

export { nombre }
