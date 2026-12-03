import { hoy } from './utils'
import { PERMISOS_ROL, NOTIF } from './catalogs'
import { jornadas } from './fichaje'

// ---------- Permisos (configurables en Configuración → Permisos) ----------
export function puede(usuario, permiso) {
  if (!usuario) return false
  if (usuario.rol === 'Administrador') return true
  return (PERMISOS_ROL[usuario.rol] || []).includes(permiso)
}
export const puedeAlguno = (usuario, lista) => !lista || lista.some((p) => puede(usuario, p))
export const veTodo = (usuario) => puede(usuario, 'operacion.todos')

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
  else if (min > 0 && disponible <= min * (1 + (Number(NOTIF.umbralAtencion) || 0) / 100)) nivel = 'Atención'
  return { fisico, reservado, disponible, nivel, valor: fisico * Number(material.valorUnitario || 0) }
}

export function conStock(data) {
  return data.materiales.map((m) => ({ ...m, ...stockDe(m, data.movimientos, data.reservas) }))
}

// ---------- Alertas ----------
export function calcularAlertas(data, usuario) {
  const out = []
  if (NOTIF.stockBajo) for (const m of conStock(data)) {
    if (m.activo === false) continue
    if (m.nivel === 'Agotado' || m.nivel === 'Crítico')
      out.push({ id: 'st-' + m.id, tipo: 'Stock bajo mínimo', nivel: m.nivel === 'Agotado' ? 'critical' : 'warning', texto: `${m.nombre}: disponible ${m.disponible} ${m.unidad || ''} (mínimo ${m.existenciaMinima || 0})`, ruta: `/inventario/materiales/${m.id}` })
  }
  const h = hoy()
  const aviso = new Date(); aviso.setDate(aviso.getDate() + Number(NOTIF.diasAvisoPrestamo || 0))
  const hAviso = aviso.toISOString().slice(0, 10)
  if (NOTIF.prestamosVencidos) for (const p of data.prestamos) {
    if (!p.fechaDevolucionReal && p.fechaDevolucionPrevista && p.fechaDevolucionPrevista <= hAviso) {
      const her = data.herramientas.find((x) => x.id === p.herramientaId)
      const resp = data.usuarios.find((x) => x.id === p.responsableId)
      out.push({ id: 'pr-' + p.id, tipo: p.fechaDevolucionPrevista < h ? 'Préstamo de herramienta vencido' : 'Préstamo por vencer', nivel: p.fechaDevolucionPrevista < h ? 'critical' : 'warning', texto: `${her?.nombre || 'Herramienta'} — ${resp?.nombre || ''} (debía devolverse ${p.fechaDevolucionPrevista.split('-').reverse().join('/')})`, ruta: '/patrimonio' })
    }
  }
  if (NOTIF.solicitudesPendientes && puede(usuario, 'solicitudes.aprobar')) {
    for (const s of data.solicitudes.filter((s) => s.estado === 'Pendiente')) {
      const sol = data.usuarios.find((u) => u.id === s.solicitanteId)
      out.push({ id: 'so-' + s.id, tipo: 'Solicitud de materiales pendiente', nivel: 'info', texto: `${s.codigo || ''} de ${sol?.nombre || '—'} (${(s.items || []).length} ítems)`, ruta: '/solicitudes' })
    }
  }
  if (NOTIF.firmasPendientes && puede(usuario, 'contratos')) for (const d of data.documentos.filter((d) => d.estado === 'Pendiente de firma')) {
    out.push({ id: 'do-' + d.id, tipo: 'Documento pendiente de firma', nivel: 'info', texto: d.titulo, ruta: `/contratos/${d.id}` })
  }
  if (NOTIF.proyectosAtrasados) for (const p of data.proyectos.filter((p) => p.fechaPrevista && p.fechaPrevista < h && !['Finalizado', 'Cancelado'].includes(p.estado) && (veTodo(usuario) || p.responsableId === usuario?.id))) {
    out.push({ id: 'pa-' + p.id, tipo: 'Proyecto atrasado', nivel: 'warning', texto: `${p.codigo} · ${p.nombre} (fin previsto ${p.fechaPrevista.split('-').reverse().join('/')})`, ruta: `/proyectos/${p.id}` })
  }
  if (NOTIF.serviciosSinAsignar && puede(usuario, 'servicios')) for (const s of data.servicios.filter((s) => !s.tecnicoId && !['Finalizado', 'Cancelado'].includes(s.estado))) {
    out.push({ id: 'sa-' + s.id, tipo: 'Servicio sin técnico', nivel: 'info', texto: `${s.codigo} · ${s.tipo} (${s.fecha?.split('-').reverse().join('/') || ''})`, ruta: `/servicios/${s.id}` })
  }
  if (puede(usuario, 'asistencia')) {
    const desde = new Date(); desde.setDate(desde.getDate() - 7)
    for (const j of jornadas(data, { desde: desde.toISOString().slice(0, 10) }).filter((j) => !j.abierta && j.incidencias.includes('Sin salida'))) {
      const u = data.usuarios.find((x) => x.id === j.usuarioId)
      out.push({ id: 'fi-' + j.id, tipo: 'Fichaje sin salida', nivel: 'warning', texto: `${u?.nombre || '—'} no fichó la salida del ${j.fecha.split('-').reverse().join('/')}`, ruta: '/asistencia' })
    }
    for (const p of data.solicitudes_fichaje.filter((p) => p.estado === 'Pendiente' && (usuario.rol === 'Administrador' || (p.usuarioId !== usuario.id && p.solicitadoPor !== usuario.id)))) {
      const u = data.usuarios.find((x) => x.id === p.usuarioId)
      out.push({ id: 'fp-' + p.id, tipo: 'Corrección de fichaje por aprobar', nivel: 'info', texto: `${u?.nombre || '—'} · ${p.fecha.split('-').reverse().join('/')}: ${p.motivo}`, ruta: '/asistencia?tab=pedidos' })
    }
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
  for (const p of data.solicitudes_fichaje) {
    if (p.usuarioId === usuario.id && p.estado !== 'Pendiente')
      out.push({ id: 'nf-' + p.id + p.estado, texto: `Tu pedido de corrección de fichaje del ${p.fecha.split('-').reverse().join('/')} fue ${p.estado === 'Aprobada' ? 'aprobado' : 'rechazado'}${p.motivoRechazo ? `: ${p.motivoRechazo}` : ''}`, ruta: '/fichaje', fecha: p.resueltoEn })
  }
  const leidas = new Set(data.notificaciones_leidas.filter((n) => n.usuarioId === usuario.id).map((n) => n.notifId))
  return out.map((n) => ({ ...n, leida: leidas.has(n.id) })).sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')))
}

export const nombre = (lista, id, campo = 'nombre') => lista.find((x) => x.id === id)?.[campo] || '—'
