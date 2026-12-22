// Fichaje (control horario): marcas de entrada, pausa y salida, y cálculo de jornadas.
// Cada marca es un registro de la colección `fichajes`:
// { usuarioId, tipo, fecha (día de la jornada), hora (ISO del celular), horaServidor (ISO, la pone Supabase),
//   lat, lng, precision, foto, observacion, origen: 'App' | 'Corrección', anulada, motivoAnulacion, motivo }
import { REGLAS } from './catalogs'
import { hoy } from './utils'

export const TIPOS_MARCA = ['Entrada', 'Inicio de pausa', 'Fin de pausa', 'Salida']
const ABRE = ['Entrada', 'Fin de pausa'] // empiezan tiempo trabajado
const CIERRA = ['Inicio de pausa', 'Salida'] // terminan tiempo trabajado
const ABANDONO_HORAS = 16 // una jornada abierta sin marcas por más de esto se considera "sin salida"

// Hora oficial de una marca: la del servidor (no se puede adulterar cambiando el reloj del celular),
// salvo las correcciones manuales, que usan la hora que cargó quien corrige.
export const horaOficial = (m) => (m.origen === 'Corrección' ? m.hora : m.horaServidor || m.hora)
export const difiereReloj = (m) => m.origen !== 'Corrección' && m.horaServidor && Math.abs(new Date(m.horaServidor) - new Date(m.hora)) > 5 * 60000

export const fmtHora = (iso) => (iso ? new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false }) : '—')
export const fmtHoras = (min) => {
  if (min == null) return '—'
  const s = min < 0 ? '-' : ''
  const a = Math.abs(Math.round(min))
  return `${s}${Math.floor(a / 60)}:${String(a % 60).padStart(2, '0')} h`
}

const orden = (a, b) => String(horaOficial(a)).localeCompare(String(horaOficial(b)))
export const validas = (lista) => lista.filter((m) => !m.anulada).sort(orden)
export const marcasDe = (data, usuarioId, fecha) => validas(data.fichajes.filter((m) => m.usuarioId === usuarioId && (!fecha || m.fecha === fecha)))

// Estado actual de una persona
export function estadoActual(data, usuarioId, ahora = new Date()) {
  const todas = marcasDe(data, usuarioId)
  const ultima = todas[todas.length - 1]
  if (!ultima || ultima.tipo === 'Salida') return { estado: 'Sin fichar', ultima, fecha: hoy() }
  const horas = (ahora - new Date(horaOficial(ultima))) / 3600000
  if (horas > ABANDONO_HORAS) return { estado: 'Sin fichar', ultima, fecha: hoy(), olvido: ultima.fecha }
  return { estado: ultima.tipo === 'Inicio de pausa' ? 'En pausa' : 'Trabajando', ultima, fecha: ultima.fecha }
}
export const ACCIONES = {
  'Sin fichar': ['Entrada'],
  Trabajando: ['Inicio de pausa', 'Salida'],
  'En pausa': ['Fin de pausa'],
}
export const TONO_ESTADO = { 'Sin fichar': 'neutral', Trabajando: 'good', 'En pausa': 'warning', 'Jornada terminada': 'info' }

// Resumen de una jornada (marcas válidas de una persona en un día)
export function resumirJornada(marcas, { abierta = false, ahora = new Date() } = {}) {
  let trabajado = 0, pausa = 0, desde = null, pausaDesde = null
  const incidencias = []
  for (const m of marcas) {
    const t = new Date(horaOficial(m))
    if (ABRE.includes(m.tipo)) {
      if (desde) incidencias.push('Entrada repetida')
      if (m.tipo === 'Fin de pausa' && pausaDesde) pausa += (t - pausaDesde) / 60000
      pausaDesde = null
      desde = t
    } else if (CIERRA.includes(m.tipo)) {
      if (desde) trabajado += (t - desde) / 60000
      else incidencias.push(`${m.tipo} sin entrada`)
      desde = null
      if (m.tipo === 'Inicio de pausa') pausaDesde = t
    }
  }
  if (desde) {
    if (abierta) trabajado += (ahora - desde) / 60000
    else incidencias.push('Sin salida')
  }
  if (pausaDesde) {
    if (abierta) pausa += (ahora - pausaDesde) / 60000
    else incidencias.push('Pausa sin cerrar')
  }
  const jornada = Number(REGLAS.jornadaHoras || 0) * 60
  const entradas = marcas.filter((m) => m.tipo === 'Entrada')
  const salidas = marcas.filter((m) => m.tipo === 'Salida')
  return {
    entrada: entradas[0] ? horaOficial(entradas[0]) : null,
    salida: salidas.length ? horaOficial(salidas[salidas.length - 1]) : null,
    trabajado: Math.round(trabajado),
    pausa: Math.round(pausa),
    extra: jornada ? Math.max(0, Math.round(trabajado - jornada)) : 0,
    faltante: jornada && !abierta ? Math.max(0, Math.round(jornada - trabajado)) : 0,
    incidencias: [...new Set(incidencias)],
    corregida: marcas.some((m) => m.origen === 'Corrección'),
    cantidad: marcas.length,
  }
}

// ---------- Tolerancia de llegada tarde ----------
// Minutos de diferencia entre la hora de entrada real y el horario habitual de la persona (perfil → Admin).
export function minutosTarde(entradaISO, horarioEntrada) {
  if (!entradaISO || !horarioEntrada) return null
  const d = new Date(entradaISO)
  const [h, m] = horarioEntrada.split(':').map(Number)
  if (Number.isNaN(h) || Number.isNaN(m)) return null
  const base = new Date(d)
  base.setHours(h, m, 0, 0)
  return Math.max(0, Math.round((d - base) / 60000))
}
const diasEnMes = (anio, mes) => new Date(anio, mes, 0).getDate()
// Rango del período de acumulación (mes calendario o quincena) que contiene `fecha` (por defecto hoy)
export function rangoPeriodo(periodo, fecha = hoy()) {
  const [anio, mes, dia] = fecha.split('-').map(Number)
  const am = String(anio), mm = String(mes).padStart(2, '0')
  const ultimo = String(diasEnMes(anio, mes)).padStart(2, '0')
  if (periodo === 'Quincenal') {
    return dia <= 15 ? { desde: `${am}-${mm}-01`, hasta: `${am}-${mm}-15` } : { desde: `${am}-${mm}-16`, hasta: `${am}-${mm}-${ultimo}` }
  }
  return { desde: `${am}-${mm}-01`, hasta: `${am}-${mm}-${ultimo}` }
}
// Suma de minutos de atraso de una persona en el período actual, comparado contra su horario habitual
export function resumenTardanzas(data, usuarioId, periodo = 'Mensual') {
  const u = data.usuarios.find((x) => x.id === usuarioId)
  if (!u?.horarioEntrada) return null
  const { desde, hasta } = rangoPeriodo(periodo)
  const entradas = jornadas(data, { usuarioId, desde, hasta }).map((j) => j.entrada).filter(Boolean)
  const totalMin = entradas.reduce((a, iso) => a + (minutosTarde(iso, u.horarioEntrada) || 0), 0)
  const tolerancia = Number(REGLAS.toleranciaLlegada || 0)
  return { desde, hasta, periodo, totalMin, tolerancia, supera: totalMin > tolerancia }
}

// Todas las jornadas (una fila por persona y día)
export function jornadas(data, { desde, hasta, usuarioId } = {}) {
  const grupos = new Map()
  for (const m of data.fichajes) {
    if (m.anulada) continue
    if (usuarioId && m.usuarioId !== usuarioId) continue
    if ((desde && m.fecha < desde) || (hasta && m.fecha > hasta)) continue
    const k = m.usuarioId + '|' + m.fecha
    if (!grupos.has(k)) grupos.set(k, [])
    grupos.get(k).push(m)
  }
  const ahora = new Date()
  const abiertas = new Map() // usuarioId -> fecha de la jornada en curso
  for (const uid of new Set([...grupos.keys()].map((k) => k.split('|')[0]))) {
    const e = estadoActual(data, uid, ahora)
    if (e.estado !== 'Sin fichar') abiertas.set(uid, e.fecha)
  }
  return [...grupos.entries()].map(([k, marcas]) => {
    const [uid, fecha] = k.split('|')
    const abierta = abiertas.get(uid) === fecha
    const r = resumirJornada(marcas.sort(orden), { abierta, ahora })
    return { id: k, usuarioId: uid, fecha, abierta, ...r, marcas }
  }).sort((a, b) => b.fecha.localeCompare(a.fecha))
}
