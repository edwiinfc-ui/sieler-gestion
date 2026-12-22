import { useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Plus, Trash2, Database, Link2, Sigma, Filter, CheckCircle2, AlertCircle } from 'lucide-react'
import { useApp } from '../../lib/store'
import { BASES, listarFuentes, obtenerFuente, ejecutarFuente, camposDe, puedeVerBase } from '../../lib/bi/fuentes'
import { OPERADORES, formatear } from '../../lib/bi/consulta'
import { FUNCIONES, compilar } from '../../lib/bi/formula'
import { Badge, Btn, Card, CardHead, Empty, Field, Input, PageHead, Select, useToast } from '../../components/ui'

const CR = [{ label: 'Inicio', to: '/' }, { label: 'Dashboards', to: '/dashboards' }, { label: 'Fuentes de datos', to: '/dashboards/fuentes' }]
const TIPOS = [{ value: 'numero', label: 'Número' }, { value: 'moneda', label: 'Moneda' }, { value: 'texto', label: 'Texto' }, { value: 'fecha', label: 'Fecha' }, { value: 'booleano', label: 'Sí / No' }]

export function Fuentes() {
  const { data, usuario } = useApp()
  const nav = useNavigate()
  const fuentes = listarFuentes(data, usuario)
  return (
    <>
      <PageHead crumbs={CR.slice(0, 2).concat({ label: 'Fuentes de datos' })} title="Fuentes de datos" desc="Las tablas del sistema listas para graficar. Creá fuentes propias para mezclar tablas (por ejemplo servicios + facturación), agregar campos calculados con fórmulas y dejar filtros fijos.">
        <Btn variant="primary" icon={Plus} to="/dashboards/fuentes/nueva">Nueva fuente</Btn>
      </PageHead>
      <div className="stack">
        <Card>
          <CardHead title="Personalizadas" />
          {fuentes.filter((f) => !f.sistema).length === 0 ? <Empty icon={Database}>Todavía no creaste fuentes personalizadas.</Empty> : (
            <div className="timeline" style={{ padding: '0 18px' }}>
              {fuentes.filter((f) => !f.sistema).map((f) => (
                <div className="ev" key={f.id} style={{ cursor: 'pointer' }} onClick={() => nav(`/dashboards/fuentes/${f.id}`)}>
                  <Database size={18} className="muted" />
                  <div className="grow"><b>{f.nombre}</b><div className="small muted">Base: {BASES[f.base]?.nombre}{(f.uniones || []).length ? ` + ${f.uniones.map((u) => BASES[u.fuente]?.nombre).join(' + ')}` : ''} · {(f.calculados || []).length} campos calculados</div></div>
                </div>
              ))}
            </div>
          )}
        </Card>
        <Card>
          <CardHead title="Del sistema" sub="Se actualizan solas con lo que se carga en el sistema." />
          <div className="timeline" style={{ padding: '0 18px' }}>
            {fuentes.filter((f) => f.sistema).map((f) => (
              <div className="ev" key={f.id} style={{ cursor: 'pointer' }} onClick={() => nav(`/dashboards/fuentes/${f.id}`)}>
                <Database size={18} className="muted" />
                <div className="grow"><b>{f.nombre}</b><div className="small muted">{f.desc} · {BASES[f.base].campos.length} campos</div></div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </>
  )
}

export function FuenteEditor() {
  const { id } = useParams()
  const { data, usuario, add, update, remove } = useApp()
  const nav = useNavigate()
  const toast = useToast()
  const original = id && id !== 'nueva' ? obtenerFuente(data, id) : null
  const soloLectura = original?.sistema
  const [f, setF] = useState(() => original ? { ...original } : { nombre: '', base: 'servicios', uniones: [], calculados: [], filtros: [] })
  const set = (p) => setF((x) => ({ ...x, ...p }))
  const formulaRef = useRef({})
  const [foco, setFoco] = useState(null)
  const bases = Object.entries(BASES).filter(([k]) => puedeVerBase(usuario, k))
  const campos = useMemo(() => camposDe(data, f), [data, f])
  const res = useMemo(() => ejecutarFuente(data, f), [data, f])
  if (id && id !== 'nueva' && !original) return <Empty>Fuente no encontrada.</Empty>

  const camposBase = (b) => (BASES[b]?.campos || []).map((c) => ({ value: c.label, label: c.label }))
  const setU = (i, p) => set({ uniones: f.uniones.map((u, j) => (j === i ? { ...u, ...p } : u)) })
  const setC = (i, p) => set({ calculados: f.calculados.map((c, j) => (j === i ? { ...c, ...p } : c)) })
  const setFi = (i, p) => set({ filtros: f.filtros.map((c, j) => (j === i ? { ...c, ...p } : c)) })
  const validar = (formula) => { try { compilar(formula); return null } catch (e) { return e.message } }
  const insertar = (txt) => {
    if (foco === null) return
    const el = formulaRef.current[foco]
    const c = f.calculados[foco]
    const pos = el?.selectionStart ?? c.formula.length
    setC(foco, { formula: c.formula.slice(0, pos) + txt + c.formula.slice(pos) })
    setTimeout(() => { el?.focus(); el?.setSelectionRange(pos + txt.length, pos + txt.length) }, 0)
  }
  const guardar = () => {
    if (!f.nombre.trim()) return toast('Poné un nombre a la fuente.', 'error')
    const err = f.calculados.map((c) => validar(c.formula) && c.nombre).filter(Boolean)
    if (err.length) return toast(`Revisá la fórmula de: ${err.join(', ')}`, 'error')
    const nombres = f.calculados.map((c) => c.nombre.trim())
    if (nombres.some((n) => !n) || new Set(nombres).size !== nombres.length) return toast('Cada campo calculado necesita un nombre único.', 'error')
    const { sistema, ...limpio } = f
    if (original) { update('fuentes_datos', original.id, limpio, 'Edición de fuente de datos'); toast('Fuente guardada.') }
    else { const r = add('fuentes_datos', { ...limpio, usuarioId: usuario.id }, 'Creación de fuente de datos'); toast('Fuente creada.'); nav(`/dashboards/fuentes/${r.id}`, { replace: true }) }
  }
  const usada = original && !soloLectura && data.dashboards.some((d) => (d.widgets || []).some((w) => w.fuenteId === original.id))

  return (
    <>
      <PageHead crumbs={[...CR, { label: original?.nombre || 'Nueva' }]} title={soloLectura ? original.nombre : original ? `Editar: ${original.nombre}` : 'Nueva fuente de datos'}
        desc={soloLectura ? `${BASES[f.base].desc} Para mezclarla o agregarle cálculos, creá una fuente nueva basada en esta.` : 'Partí de una tabla, sumale otras por un campo en común, agregá campos calculados y filtros fijos.'}>
        {soloLectura ? <Btn variant="primary" icon={Plus} onClick={() => nav('/dashboards/fuentes/nueva')}>Crear fuente basada en esta</Btn> : <>
          {original && <Btn variant="danger" icon={Trash2} disabled={usada} title={usada ? 'Está usada en un dashboard' : ''} onClick={() => { if (confirm('¿Eliminar la fuente?')) { remove('fuentes_datos', original.id, 'Eliminación de fuente de datos'); nav('/dashboards/fuentes') } }}>Eliminar</Btn>}
          <Btn variant="primary" onClick={guardar}>Guardar fuente</Btn>
        </>}
      </PageHead>
      <div className="stack">
        {!soloLectura && <>
          <Card pad>
            <div className="grid g2">
              <Field label="Nombre" req><Input value={f.nombre} onChange={(e) => set({ nombre: e.target.value })} placeholder="Ej.: Servicios con facturación" /></Field>
              <Field label="Tabla principal" hint="Cada fila del resultado es una fila de esta tabla."><Select value={f.base} onChange={(e) => set({ base: e.target.value, uniones: [], filtros: [] })} options={bases.map(([k, b]) => ({ value: k, label: b.nombre }))} /></Field>
            </div>
          </Card>

          <Card>
            <CardHead title={<span><Link2 size={16} style={{ verticalAlign: -3 }} /> Mezclar con otras tablas</span>} sub="Trae columnas de otra tabla cuando un campo coincide (como BUSCARV o una relación en Power BI).">
              <Btn size="sm" icon={Plus} onClick={() => set({ uniones: [...f.uniones, { fuente: 'clientes', claveLocal: camposBase(f.base)[0]?.value || '', claveRemota: '', prefijo: '' }] })}>Agregar tabla</Btn>
            </CardHead>
            <div className="card-pad stack" style={{ gap: 10 }}>
              {!f.uniones.length && <span className="muted small">Sin tablas mezcladas.</span>}
              {f.uniones.map((u, i) => (
                <div key={i} className="bi-union">
                  <Field label="Tabla"><Select value={u.fuente} onChange={(e) => setU(i, { fuente: e.target.value, claveRemota: '' })} options={bases.map(([k, b]) => ({ value: k, label: b.nombre }))} /></Field>
                  <Field label={`Campo en ${BASES[f.base].nombre}`}><Select value={u.claveLocal} onChange={(e) => setU(i, { claveLocal: e.target.value })} options={campos.filter((c) => !c.calculado).map((c) => ({ value: c.id, label: c.label }))} /></Field>
                  <Field label={`= campo en ${BASES[u.fuente]?.nombre}`}><Select placeholder="Seleccionar…" value={u.claveRemota} onChange={(e) => setU(i, { claveRemota: e.target.value })} options={camposBase(u.fuente)} /></Field>
                  <Field label="Prefijo de columnas"><Input value={u.prefijo} placeholder={BASES[u.fuente]?.nombre} onChange={(e) => setU(i, { prefijo: e.target.value })} /></Field>
                  <button className="icon-btn" style={{ alignSelf: 'flex-end' }} onClick={() => set({ uniones: f.uniones.filter((_, j) => j !== i) })} aria-label="Quitar"><Trash2 /></button>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <CardHead title={<span><Sigma size={16} style={{ verticalAlign: -3 }} /> Campos calculados</span>} sub="Fórmulas por fila. Tocá un campo o función de la derecha para insertarlo.">
              <Btn size="sm" icon={Plus} onClick={() => { set({ calculados: [...f.calculados, { nombre: '', tipo: 'numero', formula: '' }] }); setFoco(f.calculados.length) }}>Agregar campo</Btn>
            </CardHead>
            <div className="card-pad bi-calc">
              <div className="stack" style={{ gap: 12 }}>
                {!f.calculados.length && <span className="muted small">Ejemplos: <code>[Importe total] - [IVA]</code>, <code>SI([Estado] = "Finalizado", 1, 0)</code>, <code>DIAS([Fecha], HOY())</code>.</span>}
                {f.calculados.map((c, i) => {
                  const err = c.formula ? validar(c.formula) : null
                  return (
                    <div key={i} className="stack" style={{ gap: 6, padding: 12, border: `1px solid ${foco === i ? 'var(--brand)' : 'var(--border)'}`, borderRadius: 10 }}>
                      <div className="row" style={{ flexWrap: 'nowrap' }}>
                        <Input placeholder="Nombre del campo" value={c.nombre} onChange={(e) => setC(i, { nombre: e.target.value })} style={{ flex: 2 }} />
                        <Select value={c.tipo} onChange={(e) => setC(i, { tipo: e.target.value })} options={TIPOS} style={{ flex: 1 }} />
                        <button className="icon-btn" onClick={() => set({ calculados: f.calculados.filter((_, j) => j !== i) })} aria-label="Quitar"><Trash2 /></button>
                      </div>
                      <textarea ref={(el) => (formulaRef.current[i] = el)} className={`textarea mono ${err ? 'invalid' : ''}`} style={{ minHeight: 60 }} placeholder="= [Campo] * 2" value={c.formula} onFocus={() => setFoco(i)} onChange={(e) => setC(i, { formula: e.target.value })} />
                      <div className="small" style={{ color: err ? 'var(--critical)' : 'var(--good)' }}>{c.formula ? (err ? <><AlertCircle size={13} style={{ verticalAlign: -2 }} /> {err}</> : <><CheckCircle2 size={13} style={{ verticalAlign: -2 }} /> Fórmula válida · ejemplo: {String(formatear(res.filas[0]?.[c.nombre]) ?? '—')}</>) : ''}</div>
                    </div>
                  )
                })}
              </div>
              <div className="bi-ayuda">
                <div className="nav-title" style={{ padding: '0 0 4px' }}>Campos</div>
                <div className="row" style={{ gap: 4 }}>{campos.map((c) => <button key={c.id} type="button" className="btn sm" disabled={foco === null} onClick={() => insertar(`[${c.label}]`)}>{c.label}</button>)}</div>
                <div className="nav-title" style={{ padding: '10px 0 4px' }}>Funciones</div>
                {Object.entries(FUNCIONES).map(([k, fn]) => (
                  <button key={k} type="button" className="item" disabled={foco === null} onClick={() => insertar(`${k}(`)} style={{ display: 'block', width: '100%', textAlign: 'left', background: 'none', border: 0, padding: '4px 0', cursor: 'pointer', color: 'var(--text)' }}>
                    <code style={{ color: 'var(--brand-text)' }}>{k}{fn.args}</code> <span className="small muted">— {fn.desc}</span>
                  </button>
                ))}
                <div className="small muted" style={{ marginTop: 8 }}>Operadores: + − * / , comparaciones = &lt;&gt; &lt; &gt; &lt;= &gt;=, Y, O, &amp; para unir textos. Textos entre comillas.</div>
              </div>
            </div>
          </Card>

          <Card>
            <CardHead title={<span><Filter size={16} style={{ verticalAlign: -3 }} /> Filtros fijos</span>} sub="Se aplican siempre a esta fuente.">
              <Btn size="sm" icon={Plus} onClick={() => set({ filtros: [...f.filtros, { campo: campos[0]?.id, op: '=', valor: '' }] })}>Agregar filtro</Btn>
            </CardHead>
            <div className="card-pad stack" style={{ gap: 8 }}>
              {!f.filtros.length && <span className="muted small">Sin filtros.</span>}
              {f.filtros.map((x, i) => (
                <div key={i} className="bi-metrica">
                  <Select value={x.campo} onChange={(e) => setFi(i, { campo: e.target.value })} options={campos.map((c) => ({ value: c.id, label: c.label }))} />
                  <Select value={x.op} onChange={(e) => setFi(i, { op: e.target.value })} options={OPERADORES.map((o) => ({ value: o.v, label: o.l }))} />
                  {['vacio', 'novacio', 'estemes', 'esteano'].includes(x.op) ? <span /> : <Input value={x.valor || ''} onChange={(e) => setFi(i, { valor: e.target.value })} />}
                  <button className="icon-btn" onClick={() => set({ filtros: f.filtros.filter((_, j) => j !== i) })} aria-label="Quitar"><Trash2 /></button>
                </div>
              ))}
            </div>
          </Card>
        </>}

        <Card>
          <CardHead title="Vista previa de los datos" sub={`${res.filas.length} filas · ${campos.length} campos${res.error ? ' · ' + res.error : ''}`} />
          {!res.filas.length ? <Empty>La fuente no tiene filas todavía (o los filtros las excluyen).</Empty> : (
            <div className="table-wrap" style={{ maxHeight: 420 }}>
              <table className="table">
                <thead><tr>{campos.map((c) => <th key={c.id}>{c.label}{c.calculado && <Badge tone="info">ƒ</Badge>}</th>)}</tr></thead>
                <tbody>{res.filas.slice(0, 50).map((r, i) => <tr key={i}>{campos.map((c) => <td key={c.id} className={['numero', 'moneda'].includes(c.tipo) ? 'right mono' : ''} style={{ whiteSpace: 'nowrap' }}>{typeof r[c.id] === 'boolean' ? (r[c.id] ? 'Sí' : 'No') : formatear(r[c.id], c.tipo === 'moneda' ? 'moneda' : '')}</td>)}</tr>)}</tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </>
  )
}
