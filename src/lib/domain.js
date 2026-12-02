import { hoy } from './utils'

// ---------- Permisos ----------
const P = {
  Administrador: '*',
  Gestor: ['proyectos', 'servicios', 'solicitudes.aprobar', 'clientes', 'facturacion', 'contratos', 'proveedores', 'auditoria', 'informes', 'inventario.movimientos', 'reservas', 'patrimonio', 'materiales', 'dashboards'],
  'Responsable de inventario': ['materiales', 'inventario.movimientos', 'reservas', 'inventario.fisico', 'proveedores', 'patrimonio', 'solicitudes.aprobar', 'dashboards'],
  Técnico: ['salidas.propias', 'solicitar', 'servicios.ejecutar', 'dashboards'],
}
export function puede(usuario, permiso) {
  if (!usuario) return false
  const p = P[usuario.rol]
  return p === '*' || (Array.isArray(p) && p.includes(permiso))
}

// ---------- Stock ----------
export function stockDe(material, movimientos, reservas) {
  let fisico = Number(material.stockInicial || 0)
  for (const m of movimientos) {
    if (m.materialId !== material.id || m.anulado) continue
    const c = Number(m.cantidad || 0)
    if (m.tipo === 'Entrada' || m.tipo === 'Devolución') fisico += c
    else if (m.tipo === 'Salida') fisico -= c
    else if (m.tipo === 'Ajuste') fisico += c // con signo
  }
  const reservado = reservas.filter((r) => r.materialId === material.id && r.estado === 'Activa').reduce((a, r) => a + Number(r.cantidad || 0), 0)
  const disponible = fisico - reservado
  const min = Number(material.existenciaMinima || 0)
  let nivel = 'Normal'
  if (disponible <= 0) nivel = 'Agotado'
  else if (min > 0 && disponible <= min) nivel = 'Crítico'
  else if (min > 0 && disponible <= min * 1.5) nivel = 'Atención'
  return { fisico, reservado, disponible, nivel, valor: fisico * Number(material.valorUnitario || 0) }
}

export function conStock(data) {
  return data.materiales.map((m) => ({ ...m, ...stockDe(m, data.movimientos, data.reservas) }))
}

// ---------- Alertas ----------
export function calcularAlertas(data, usuario) {
  const out = []
  for (const m of conStock(data)) {
    if (m.activo === false) continue
    if (m.nivel === 'Agotado' || m.nivel === 'Crítico')
      out.push({ id: 'st-' + m.id, tipo: 'Stock bajo mínimo', nivel: m.nivel === 'Agotado' ? 'critical' : 'warning', texto: `${m.nombre}: disponible ${m.disponible} ${m.unidad || ''} (mínimo ${m.existenciaMinima || 0})`, ruta: `/inventario/materiales/${m.id}` })
  }
  const h = hoy()
  for (const p of data.prestamos) {
    if (!p.fechaDevolucionReal && p.fechaDevolucionPrevista && p.fechaDevolucionPrevista < h) {
      const her = data.herramientas.find((x) => x.id === p.herramientaId)
      const resp = data.usuarios.find((x) => x.id === p.responsableId)
      out.push({ id: 'pr-' + p.id, tipo: 'Préstamo de herramienta vencido', nivel: 'critical', texto: `${her?.nombre || 'Herramienta'} — ${resp?.nombre || ''} (debía devolverse ${p.fechaDevolucionPrevista.split('-').reverse().join('/')})`, ruta: '/patrimonio' })
    }
  }
  if (puede(usuario, 'solicitudes.aprobar')) {
    for (const s of data.solicitudes.filter((s) => s.estado === 'Pendiente')) {
      const sol = data.usuarios.find((u) => u.id === s.solicitanteId)
      out.push({ id: 'so-' + s.id, tipo: 'Solicitud de materiales pendiente', nivel: 'info', texto: `${s.codigo || ''} de ${sol?.nombre || '—'} (${(s.items || []).length} ítems)`, ruta: '/solicitudes' })
    }
  }
  for (const d of data.documentos.filter((d) => d.estado === 'Pendiente de firma')) {
    out.push({ id: 'do-' + d.id, tipo: 'Documento pendiente de firma', nivel: 'info', texto: d.titulo, ruta: `/contratos/${d.id}` })
  }
  return out
}

// Notificaciones personales (asignaciones al usuario)
export function calcularNotificaciones(data, usuario) {
  if (!usuario) return []
  const out = []
  for (const s of data.servicios) {
    if (s.tecnicoId === usuario.id && !['Finalizado', 'Cancelado'].includes(s.estado))
      out.push({ id: 'ns-' + s.id, texto: `Servicio ${s.codigo} asignado: ${s.tipo} — ${s.fecha?.split('-').reverse().join('/') || ''}`, ruta: `/servicios/${s.id}`, fecha: s.creadoEn })
  }
  for (const p of data.proyectos) {
    if (p.responsableId === usuario.id && !['Finalizado', 'Cancelado'].includes(p.estado))
      out.push({ id: 'np-' + p.id, texto: `Sos responsable del proyecto ${p.codigo}: ${p.nombre}`, ruta: `/proyectos/${p.id}`, fecha: p.creadoEn })
  }
  for (const s of data.solicitudes) {
    if (s.solicitanteId === usuario.id && s.estado !== 'Pendiente')
      out.push({ id: 'nq-' + s.id + s.estado, texto: `Tu solicitud ${s.codigo} fue ${s.estado.toLowerCase()}`, ruta: '/solicitudes', fecha: s.actualizadoEn })
  }
  for (const p of data.prestamos) {
    if (p.responsableId === usuario.id && !p.fechaDevolucionReal) {
      const h = data.herramientas.find((x) => x.id === p.herramientaId)
      out.push({ id: 'nh-' + p.id, texto: `Tenés asignada la herramienta ${h?.nombre || ''}`, ruta: '/patrimonio', fecha: p.creadoEn })
    }
  }
  const leidas = new Set(data.notificaciones_leidas.filter((n) => n.usuarioId === usuario.id).map((n) => n.notifId))
  return out.map((n) => ({ ...n, leida: leidas.has(n.id) })).sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')))
}

export const nombre = (lista, id, campo = 'nombre') => lista.find((x) => x.id === id)?.[campo] || '—'
