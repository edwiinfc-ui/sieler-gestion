// Filtros, agrupación y agregación para los gráficos de los dashboards.
import { compilar, evaluar } from './formula'
import { hoy } from '../utils'

export const OPERADORES = [
  { v: '=', l: 'es igual a' }, { v: '!=', l: 'es distinto de' }, { v: 'en', l: 'es uno de (separar con ;)' },
  { v: 'contiene', l: 'contiene' }, { v: '>', l: 'mayor que' }, { v: '>=', l: 'mayor o igual' }, { v: '<', l: 'menor que' }, { v: '<=', l: 'menor o igual' },
  { v: 'vacio', l: 'está vacío' }, { v: 'novacio', l: 'no está vacío' },
  { v: 'ultimos', l: 'en los últimos N días' }, { v: 'estemes', l: 'es de este mes' }, { v: 'esteano', l: 'es de este año' }, { v: 'entre', l: 'entre fechas (desde;hasta)' },
]
export const AGREGACIONES = [
  { v: 'suma', l: 'Suma' }, { v: 'contar', l: 'Cantidad de registros' }, { v: 'distintos', l: 'Cantidad de valores distintos' },
  { v: 'promedio', l: 'Promedio' }, { v: 'min', l: 'Mínimo' }, { v: 'max', l: 'Máximo' }, { v: 'formula', l: 'Fórmula entre métricas' },
]
export const GRANULARIDADES = [{ v: '', l: 'Valor exacto' }, { v: 'dia', l: 'Día' }, { v: 'semana', l: 'Semana' }, { v: 'mes', l: 'Mes' }, { v: 'trimestre', l: 'Trimestre' }, { v: 'ano', l: 'Año' }]

const vacio = (v) => v === null || v === undefined || v === ''
const n = (v) => (typeof v === 'number' ? v : Number(v))
const cmp = (a, b) => { const x = n(a), y = n(b); return !isNaN(x) && !isNaN(y) && a !== '' && b !== '' ? x - y : String(a ?? '').localeCompare(String(b ?? ''), 'es', { numeric: true }) }

export function pasaFiltro(v, f) {
  const val = f.valor ?? ''
  switch (f.op) {
    case '=': return typeof v === 'boolean' ? String(v) === String(val).toLowerCase().replace('sí', 'true').replace('si', 'true').replace('no', 'false') : String(v ?? '').toLowerCase() === String(val).toLowerCase()
    case '!=': return String(v ?? '').toLowerCase() !== String(val).toLowerCase()
    case 'en': return String(val).split(';').map((x) => x.trim().toLowerCase()).includes(String(v ?? '').toLowerCase())
    case 'contiene': return String(v ?? '').toLowerCase().includes(String(val).toLowerCase())
    case '>': return !vacio(v) && cmp(v, val) > 0
    case '>=': return !vacio(v) && cmp(v, val) >= 0
    case '<': return !vacio(v) && cmp(v, val) < 0
    case '<=': return !vacio(v) && cmp(v, val) <= 0
    case 'vacio': return vacio(v)
    case 'novacio': return !vacio(v)
    case 'ultimos': { if (vacio(v)) return false; const d = new Date(); d.setDate(d.getDate() - Number(val || 30)); return String(v).slice(0, 10) >= d.toISOString().slice(0, 10) && String(v).slice(0, 10) <= hoy() }
    case 'estemes': return String(v ?? '').slice(0, 7) === hoy().slice(0, 7)
    case 'esteano': return String(v ?? '').slice(0, 4) === hoy().slice(0, 4)
    case 'entre': { const [a, b] = String(val).split(';').map((x) => x.trim()); const s = String(v ?? '').slice(0, 10); return !vacio(v) && (!a || s >= a) && (!b || s <= b) }
    case 'valores': return (f.valores || []).map((x) => String(x)).includes(String(v ?? ''))
    default: return true
  }
}

export function aplicarFiltros(filas, filtros) {
  const fs = (filtros || []).filter((f) => f.campo && f.op)
  if (!fs.length) return filas
  return filas.filter((r) => fs.every((f) => !(f.campo in r) || pasaFiltro(r[f.campo], f)))
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
export function agrupar(v, gran) {
  if (vacio(v)) return '(vacío)'
  if (typeof v === 'boolean') return v ? 'Sí' : 'No'
  if (!gran) return v
  const s = String(v).slice(0, 10)
  const d = new Date(s + 'T00:00:00')
  if (isNaN(d)) return v
  if (gran === 'dia') return s
  if (gran === 'mes') return s.slice(0, 7)
  if (gran === 'ano') return s.slice(0, 4)
  if (gran === 'trimestre') return `${s.slice(0, 4)}-T${Math.floor(d.getMonth() / 3) + 1}`
  if (gran === 'semana') { const x = new Date(d); x.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return x.toISOString().slice(0, 10) }
  return v
}
export function etiquetaGrupo(k, gran) {
  if (gran === 'mes' && /^\d{4}-\d{2}$/.test(k)) return `${MESES[Number(k.slice(5)) - 1]} ${k.slice(2, 4)}`
  if ((gran === 'dia' || gran === 'semana') && /^\d{4}-\d{2}-\d{2}$/.test(k)) return `${k.slice(8)}/${k.slice(5, 7)}${gran === 'semana' ? ' (sem.)' : ''}`
  return String(k)
}

function agregar(vals, agg) {
  const nums = vals.map(n).filter((x) => !isNaN(x))
  switch (agg) {
    case 'contar': return vals.length
    case 'distintos': return new Set(vals.filter((x) => !vacio(x)).map(String)).size
    case 'promedio': return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0
    case 'min': return nums.length ? Math.min(...nums) : 0
    case 'max': return nums.length ? Math.max(...nums) : 0
    default: return nums.reduce((a, b) => a + b, 0)
  }
}

export const etiquetaMetrica = (m) => m.nombre || (m.agg === 'contar' ? 'Cantidad' : m.agg === 'formula' ? 'Fórmula' : `${AGREGACIONES.find((a) => a.v === m.agg)?.l || ''} de ${m.campo}`)

// Calcula las métricas de un grupo de filas (incluye fórmulas entre métricas)
function metricas(filas, defs) {
  const out = {}
  for (const m of defs.filter((x) => x.agg !== 'formula')) out[etiquetaMetrica(m)] = agregar(m.agg === 'contar' ? filas : filas.map((r) => r[m.campo]), m.agg)
  for (const m of defs.filter((x) => x.agg === 'formula')) {
    try { const v = evaluar(compilar(m.formula).ast, out); out[etiquetaMetrica(m)] = typeof v === 'number' && isFinite(v) ? v : 0 } catch { out[etiquetaMetrica(m)] = 0 }
  }
  return out
}

/**
 * Ejecuta la consulta de un gráfico.
 * w: { dimension, granularidad, serie, metricas:[{campo,agg,nombre,formula}], filtros, orden:{por,dir}, limite }
 * Devuelve { filas:[{_k, _label, <métrica>...}], claves:[nombres de series/métricas], total:{...} }
 */
export function consultar(filasFuente, w, filtrosExtra = []) {
  const defs = (w.metricas || []).length ? w.metricas : [{ agg: 'contar' }]
  const filas = aplicarFiltros(aplicarFiltros(filasFuente, w.filtros), filtrosExtra)
  const total = metricas(filas, defs)
  const nombres = defs.map(etiquetaMetrica)
  if (!w.dimension) return { filas: [{ _k: 'Total', _label: 'Total', ...total }], claves: nombres, total, n: filas.length }

  const grupos = new Map()
  for (const r of filas) {
    const k = agrupar(r[w.dimension], w.granularidad)
    if (!grupos.has(k)) grupos.set(k, [])
    grupos.get(k).push(r)
  }
  let claves = nombres
  let out
  if (w.serie && w.serie !== w.dimension) {
    // Desglose: una columna por valor de la serie (con la primera métrica)
    const m0 = nombres[0]
    const valoresSerie = new Map()
    out = [...grupos.entries()].map(([k, rs]) => {
      const o = { _k: k, _label: etiquetaGrupo(k, w.granularidad), _total: 0 }
      const sub = new Map()
      for (const r of rs) { const s = agrupar(r[w.serie], w.granularidadSerie); if (!sub.has(s)) sub.set(s, []); sub.get(s).push(r) }
      for (const [s, rs2] of sub) { const v = metricas(rs2, defs)[m0]; o[String(s)] = v; o._total += v; valoresSerie.set(String(s), (valoresSerie.get(String(s)) || 0) + v) }
      return o
    })
    claves = [...valoresSerie.entries()].sort((a, b) => (w.granularidadSerie ? cmp(a[0], b[0]) : b[1] - a[1])).map(([s]) => s)
    if (claves.length > 8 && w.tipo !== 'dinamica') { // más de 8 series: se agrupan en "Otros"
      const resto = claves.slice(7)
      for (const o of out) { o.Otros = resto.reduce((a, s) => a + (o[s] || 0), 0); resto.forEach((s) => delete o[s]) }
      claves = [...claves.slice(0, 7), 'Otros']
    }
    for (const o of out) for (const c of claves) o[c] ??= 0
  } else {
    out = [...grupos.entries()].map(([k, rs]) => ({ _k: k, _label: etiquetaGrupo(k, w.granularidad), ...metricas(rs, defs) }))
  }
  const por = w.orden?.por || (w.granularidad ? 'dimension' : 'valor')
  const dir = w.orden?.dir || (por === 'dimension' ? 'asc' : 'desc')
  const valorOrden = (o) => (w.serie ? o._total : o[nombres[0]])
  out.sort((a, b) => (por === 'dimension' ? cmp(a._k, b._k) : valorOrden(a) - valorOrden(b)) * (dir === 'asc' ? 1 : -1))
  if (w.limite && Number(w.limite) > 0 && out.length > Number(w.limite)) out = out.slice(0, Number(w.limite))
  return { filas: out, claves, total, n: filas.length }
}

// Tabla dinámica: filas = dimensión, columnas = serie, valores = métricas
export function pivot(filasFuente, w, filtrosExtra) {
  return consultar(filasFuente, w, filtrosExtra)
}

export function formatear(v, formato, moneda = 'ARS', decimales) {
  if (v === null || v === undefined || v === '') return '—'
  if (typeof v !== 'number') return String(v)
  const d = decimales ?? (formato === 'porcentaje' ? 1 : Math.abs(v) < 10 && v % 1 ? 2 : 0)
  const s = (x) => x.toLocaleString('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d })
  if (formato === 'moneda') return `${moneda} ${s(v)}`
  if (formato === 'porcentaje') return `${s(v * 100)}%`
  if (formato === 'compacto') return Intl.NumberFormat('es-AR', { notation: 'compact', maximumFractionDigits: 1 }).format(v)
  return s(v)
}
