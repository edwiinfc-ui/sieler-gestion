import { useMemo } from 'react'
import { ResponsiveContainer, BarChart, Bar, LineChart, Line, AreaChart, Area, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts'
import { useTheme } from '../../lib/theme'
import { consultar, formatear, etiquetaMetrica } from '../../lib/bi/consulta'
import { Empty } from '../ui'

// Paleta categórica validada (orden fijo, nunca ciclado). Claro / oscuro.
const PAL = {
  light: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'],
  dark: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'],
}
const OTROS = { light: '#9a9a9a', dark: '#6f6f6f' }

export const TIPOS_GRAFICO = [
  { v: 'kpi', l: 'Número (KPI)', grupo: 'Indicadores' },
  { v: 'medidor', l: 'Medidor con meta', grupo: 'Indicadores' },
  { v: 'barras', l: 'Columnas', grupo: 'Comparar' },
  { v: 'barrasH', l: 'Barras horizontales', grupo: 'Comparar' },
  { v: 'apiladas', l: 'Columnas apiladas', grupo: 'Comparar' },
  { v: 'lineas', l: 'Líneas', grupo: 'Evolución' },
  { v: 'area', l: 'Área', grupo: 'Evolución' },
  { v: 'dona', l: 'Dona', grupo: 'Composición' },
  { v: 'torta', l: 'Torta', grupo: 'Composición' },
  { v: 'tabla', l: 'Tabla', grupo: 'Tablas' },
  { v: 'dinamica', l: 'Tabla dinámica', grupo: 'Tablas' },
  { v: 'texto', l: 'Texto / título', grupo: 'Otros' },
  { v: 'filtro', l: 'Control de filtro (lista)', grupo: 'Controles' },
  { v: 'filtroFecha', l: 'Control de período', grupo: 'Controles' },
]

export function usePaleta() {
  const { oscuro } = useTheme()
  return { colores: oscuro ? PAL.dark : PAL.light, otros: oscuro ? OTROS.dark : OTROS.light, oscuro }
}

const ejeColor = 'var(--text-3)'
const leyendaTxt = (v) => <span style={{ color: 'var(--text-2)' }}>{v}</span>

function Tip({ active, payload, label, fmt }) {
  if (!active || !payload?.length) return null
  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', boxShadow: 'var(--shadow-lg)', fontSize: 12.5 }}>
      <div style={{ fontWeight: 600, marginBottom: 4 }}>{label ?? payload[0]?.name}</div>
      {payload.map((p) => (
        <div key={p.dataKey || p.name} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span style={{ width: 9, height: 9, borderRadius: 2, background: p.color || p.payload?.fill }} />
          <span style={{ color: 'var(--text-2)' }}>{p.name}</span>
          <b style={{ marginLeft: 'auto' }}>{fmt(p.value)}</b>
        </div>
      ))}
    </div>
  )
}

export default function Grafico({ w, filas, filtrosExtra, moneda, onSeleccion, seleccion, alto = 260 }) {
  const { colores, otros } = usePaleta()
  const res = useMemo(() => (['texto', 'filtro', 'filtroFecha'].includes(w.tipo) ? null : consultar(filas || [], w, filtrosExtra)), [filas, w, filtrosExtra])
  const fmt = (v) => formatear(v, w.formato, moneda, w.decimales)
  const color = (k, i) => (k === 'Otros' ? otros : colores[i % colores.length])

  if (w.tipo === 'texto') return <div style={{ whiteSpace: 'pre-wrap', fontSize: w.tamano === 'grande' ? 22 : 14, fontWeight: w.tamano === 'grande' ? 700 : 400 }}>{w.texto || ''}</div>
  if (!res) return null
  if (!res.filas.length || (res.n === 0 && !['kpi', 'medidor'].includes(w.tipo))) return <Empty>Sin datos para mostrar todavía.</Empty>

  const nombres = (w.metricas?.length ? w.metricas : [{ agg: 'contar' }]).map(etiquetaMetrica)
  const claves = res.claves
  const click = (d) => onSeleccion && d && onSeleccion(d._k ?? d.payload?._k)
  const opac = (k) => (seleccion?.length && !seleccion.includes(String(k)) ? 0.35 : 1)

  if (w.tipo === 'kpi' || w.tipo === 'medidor') {
    const v = res.total[nombres[0]]
    const meta = Number(w.meta || 0)
    const pct = meta ? v / meta : null
    return (
      <div>
        <div className="mono" style={{ fontSize: fmt(v).length > 12 ? 24 : fmt(v).length > 8 ? 28 : 34, fontWeight: 700, lineHeight: 1.15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={fmt(v)}>{fmt(v)}</div>
        {nombres.slice(1).map((nm) => <div key={nm} className="muted small">{nm}: <b style={{ color: 'var(--text)' }}>{formatear(res.total[nm], w.formato, moneda, w.decimales)}</b></div>)}
        {w.tipo === 'medidor' && meta > 0 && (
          <div style={{ marginTop: 12 }}>
            <div className="bar-track" style={{ height: 12 }}><div className="bar-fill" style={{ width: `${Math.min(100, Math.max(0, pct * 100))}%`, background: pct >= 1 ? 'var(--good)' : pct >= 0.7 ? 'var(--warning)' : 'var(--critical)' }} /></div>
            <div className="row small muted" style={{ marginTop: 4 }}><span className="grow">{formatear(pct, 'porcentaje')} de la meta</span><span>Meta: {fmt(meta)}</span></div>
          </div>
        )}
      </div>
    )
  }

  if (w.tipo === 'tabla' || w.tipo === 'dinamica') {
    const cols = w.tipo === 'dinamica' && w.serie ? claves : nombres
    return (
      <div className="table-wrap" style={{ maxHeight: alto + 40, overflowY: 'auto' }}>
        <table className="table">
          <thead><tr><th>{w.dimension || ''}</th>{cols.map((c) => <th key={c} className="right">{c}</th>)}{w.tipo === 'dinamica' && w.serie && <th className="right">Total</th>}</tr></thead>
          <tbody>
            {res.filas.map((r) => (
              <tr key={r._k} className={onSeleccion ? 'click' : ''} onClick={() => click(r)} style={{ opacity: opac(r._k) }}>
                <td>{r._label}</td>{cols.map((c) => <td key={c} className="right mono">{fmt(r[c])}</td>)}{w.tipo === 'dinamica' && w.serie && <td className="right mono"><b>{fmt(r._total)}</b></td>}
              </tr>
            ))}
          </tbody>
          {w.totales !== false && (
            <tfoot><tr><td><b>Total</b></td>{cols.map((c) => <td key={c} className="right mono"><b>{fmt(w.serie ? res.filas.reduce((a, r) => a + (r[c] || 0), 0) : res.total[c])}</b></td>)}{w.tipo === 'dinamica' && w.serie && <td className="right mono"><b>{fmt(res.filas.reduce((a, r) => a + (r._total || 0), 0))}</b></td>}</tr></tfoot>
          )}
        </table>
      </div>
    )
  }

  if (w.tipo === 'torta' || w.tipo === 'dona') {
    const k = nombres[0]
    let datos = res.filas.map((r) => ({ name: r._label, _k: r._k, value: r[k] })).filter((d) => d.value > 0)
    if (datos.length > 8) datos = [...datos.slice(0, 7), { name: 'Otros', _k: '__otros', value: datos.slice(7).reduce((a, d) => a + d.value, 0) }]
    return (
      <ResponsiveContainer width="100%" height={alto}>
        <PieChart>
          <Pie data={datos} dataKey="value" nameKey="name" innerRadius={w.tipo === 'dona' ? '55%' : 0} outerRadius="85%" paddingAngle={datos.length > 1 ? 1 : 0} stroke="var(--surface)" strokeWidth={2} onClick={(d) => click(d)} isAnimationActive={false}>
            {datos.map((d, i) => <Cell key={d._k} fill={color(d.name, i)} opacity={opac(d._k)} cursor={onSeleccion ? 'pointer' : undefined} />)}
          </Pie>
          <Tooltip content={<Tip fmt={fmt} />} />
          <Legend wrapperStyle={{ fontSize: 12 }} iconType="square" iconSize={9} formatter={leyendaTxt} />
        </PieChart>
      </ResponsiveContainer>
    )
  }

  const series = w.serie ? claves : nombres
  const horiz = w.tipo === 'barrasH'
  const comun = { data: res.filas, margin: { top: 8, right: 12, bottom: 4, left: horiz ? 8 : 0 } }
  const ejes = horiz ? <>
    <XAxis type="number" tick={{ fill: ejeColor, fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => formatear(v, w.formato === 'moneda' ? 'compacto' : w.formato, moneda)} />
    <YAxis type="category" dataKey="_label" width={120} tick={{ fill: ejeColor, fontSize: 11 }} axisLine={false} tickLine={false} />
  </> : <>
    <XAxis dataKey="_label" tick={{ fill: ejeColor, fontSize: 11 }} axisLine={{ stroke: 'var(--border)' }} tickLine={false} interval="preserveStartEnd" minTickGap={8} />
    <YAxis tick={{ fill: ejeColor, fontSize: 11 }} axisLine={false} tickLine={false} width={56} tickFormatter={(v) => formatear(v, w.formato === 'moneda' || Math.abs(v) >= 10000 ? 'compacto' : w.formato, moneda)} />
  </>
  const grid = <CartesianGrid stroke="var(--border)" strokeDasharray="0" vertical={horiz} horizontal={!horiz} />
  const tip = <Tooltip content={<Tip fmt={fmt} />} cursor={{ fill: 'var(--surface-2)', stroke: 'var(--border-strong)' }} />
  const leyenda = series.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} iconType="square" iconSize={9} formatter={leyendaTxt} />
  const altoReal = horiz ? Math.max(alto, res.filas.length * 26 + 30) : alto

  if (w.tipo === 'lineas' || w.tipo === 'area') {
    const C = w.tipo === 'area' ? AreaChart : LineChart
    return (
      <ResponsiveContainer width="100%" height={alto}>
        <C {...comun} onClick={(e) => e?.activePayload && click(e.activePayload[0].payload)}>
          {grid}{ejes}{tip}{leyenda}
          {series.map((s, i) => w.tipo === 'area'
            ? <Area key={s} type="monotone" dataKey={s} stackId={w.apilar ? 'a' : undefined} stroke={color(s, i)} fill={color(s, i)} fillOpacity={0.18} strokeWidth={2} isAnimationActive={false} dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--surface)' }} />
            : <Line key={s} type="monotone" dataKey={s} stroke={color(s, i)} strokeWidth={2} dot={res.filas.length < 24 ? { r: 3, strokeWidth: 2, stroke: 'var(--surface)', fill: color(s, i) } : false} activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--surface)' }} isAnimationActive={false} />)}
        </C>
      </ResponsiveContainer>
    )
  }

  return (
    <ResponsiveContainer width="100%" height={altoReal}>
      <BarChart {...comun} layout={horiz ? 'vertical' : 'horizontal'} barCategoryGap="22%" barGap={2}>
        {grid}{ejes}{tip}{leyenda}
        {series.map((s, i) => (
          <Bar key={s} dataKey={s} stackId={w.tipo === 'apiladas' ? 'a' : undefined} fill={color(s, i)} radius={w.tipo === 'apiladas' ? 0 : horiz ? [0, 4, 4, 0] : [4, 4, 0, 0]} maxBarSize={48} isAnimationActive={false} onClick={(d) => click(d)} cursor={onSeleccion ? 'pointer' : undefined} stroke="var(--surface)" strokeWidth={w.tipo === 'apiladas' ? 1 : 0}>
            {series.length === 1 && res.filas.map((r) => <Cell key={r._k} opacity={opac(r._k)} />)}
          </Bar>
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}
