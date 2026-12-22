import { useMemo, useState } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import {
  Plus, Pencil, Eye, Copy, Trash2, ArrowLeft, ArrowRight, Database, Home, Share2, X, LayoutDashboard, Save, Printer,
  Filter, BarChart3, LineChart, PieChart, Table2, Gauge, Hash, Type, CalendarRange, ListFilter, Rows3, AreaChart, BarChartHorizontal, BarChartBig,
} from 'lucide-react'
import { useApp } from '../../lib/store'
import { puede } from '../../lib/domain'
import { ROLES } from '../../lib/catalogs'
import { uid } from '../../lib/utils'
import { listarFuentes, obtenerFuente, ejecutarFuente, camposDe, puedeVerFuente } from '../../lib/bi/fuentes'
import { AGREGACIONES, GRANULARIDADES, OPERADORES, agrupar, etiquetaMetrica } from '../../lib/bi/consulta'
import Grafico, { TIPOS_GRAFICO } from '../../components/bi/Grafico'
import { Badge, Btn, Card, Empty, Field, Input, Modal, PageHead, Select, Textarea, useToast } from '../../components/ui'
import { PLANTILLAS } from './plantillas'

const ICONO = { kpi: Hash, medidor: Gauge, barras: BarChartBig, barrasH: BarChartHorizontal, apiladas: BarChart3, lineas: LineChart, area: AreaChart, dona: PieChart, torta: PieChart, tabla: Table2, dinamica: Rows3, texto: Type, filtro: ListFilter, filtroFecha: CalendarRange }
const ANCHOS = [{ v: 3, l: '1/4' }, { v: 4, l: '1/3' }, { v: 6, l: '1/2' }, { v: 8, l: '2/3' }, { v: 12, l: 'Completo' }]
const ALTOS = { s: 180, m: 260, l: 380 }

// ---------------- Permisos de dashboards ----------------
export function panelesConfig(data) { return data.config.find((c) => c.id === 'paneles') || { id: 'paneles', todos: '', roles: {}, usuarios: {} } }
export function panelAsignado(data, usuario) {
  const p = panelesConfig(data)
  return p.usuarios?.[usuario.id] || p.roles?.[usuario.rol] || p.todos || ''
}
export function puedeVer(d, u, data) {
  if (!d || !u) return false
  if (d.usuarioId === u.id || u.rol === 'Administrador') return true
  const v = d.visibilidad || { tipo: d.compartido ? 'todos' : 'privado' }
  if (v.tipo === 'todos') return true
  if (v.tipo === 'roles' && (v.roles || []).includes(u.rol)) return true
  if (v.tipo === 'usuarios' && (v.usuarios || []).includes(u.id)) return true
  return data ? panelAsignado(data, u) === d.id : false
}
export const puedeEditar = (d, u) => !!d && !!u && (d.usuarioId === u.id || u.rol === 'Administrador' || (d.editores || []).includes(u.id))
const textoVisibilidad = (d, data) => {
  const v = d.visibilidad || { tipo: d.compartido ? 'todos' : 'privado' }
  if (v.tipo === 'todos') return 'Todos'
  if (v.tipo === 'roles') return (v.roles || []).join(', ') || 'Nadie'
  if (v.tipo === 'usuarios') return (v.usuarios || []).map((id) => data.usuarios.find((u) => u.id === id)?.nombre).filter(Boolean).join(', ') || 'Nadie'
  return 'Solo yo'
}

// ---------------- Lista ----------------
export function Dashboards() {
  const { data, usuario, add } = useApp()
  const nav = useNavigate()
  const toast = useToast()
  const [nuevo, setNuevo] = useState(false)
  const visibles = data.dashboards.filter((d) => Array.isArray(d.widgets) && puedeVer(d, usuario, data))
  const pc = panelesConfig(data)
  const esPanelDe = (id) => [pc.todos === id && 'Todos', ...Object.entries(pc.roles || {}).filter(([, v]) => v === id).map(([r]) => r), ...Object.entries(pc.usuarios || {}).filter(([, v]) => v === id).map(([u]) => data.usuarios.find((x) => x.id === u)?.nombre)].filter(Boolean)

  const crear = (plantilla, nombre) => {
    const base = plantilla ? PLANTILLAS[plantilla] : null
    const r = add('dashboards', {
      nombre: nombre || base?.nombre || 'Nuevo dashboard', descripcion: base?.descripcion || '', usuarioId: usuario.id,
      visibilidad: { tipo: 'privado', roles: [], usuarios: [] }, editores: [],
      widgets: (base?.widgets || []).map((w) => ({ ...w, id: uid('w') })),
    }, 'Creación de dashboard')
    toast('Dashboard creado.')
    nav(`/dashboards/${r.id}${base ? '' : '?editar=1'}`)
  }

  return (
    <>
      <PageHead crumbs={[{ label: 'Inicio', to: '/' }, { label: 'Dashboards' }]} title="Dashboards" desc="Tableros como en Power BI o Looker Studio: elegí los datos, armá gráficos, sumá campos calculados y decidí quién los ve. Un administrador puede definir uno como panel principal.">
        <Btn icon={Database} to="/dashboards/fuentes">Fuentes de datos</Btn>
        {usuario.rol === 'Administrador' && <Btn icon={Home} to="/dashboards/paneles">Paneles principales</Btn>}
        <Btn variant="primary" icon={Plus} onClick={() => setNuevo(true)}>Nuevo dashboard</Btn>
      </PageHead>
      {!visibles.length ? <Card><Empty icon={LayoutDashboard}>Todavía no hay dashboards. Creá uno en blanco o partí de una plantilla.</Empty></Card> : (
        <div className="grid g3">
          {visibles.map((d) => {
            const panel = esPanelDe(d.id)
            return (
              <Card pad key={d.id} style={{ cursor: 'pointer' }} onClick={() => nav(`/dashboards/${d.id}`)}>
                <div className="row" style={{ alignItems: 'flex-start' }}>
                  <div className="brand-logo" style={{ width: 38, height: 38, background: 'var(--brand-soft)', color: 'var(--brand-text)' }}><LayoutDashboard size={19} /></div>
                  <div className="grow">
                    <b>{d.nombre}</b>
                    <div className="muted small">{d.widgets.length} elemento{d.widgets.length !== 1 ? 's' : ''} · de {data.usuarios.find((u) => u.id === d.usuarioId)?.nombre || '—'}</div>
                  </div>
                </div>
                {d.descripcion && <p className="small muted" style={{ margin: '10px 0 0' }}>{d.descripcion}</p>}
                <div className="row" style={{ marginTop: 12, gap: 6 }}>
                  <Badge tone="neutral">Ve: {textoVisibilidad(d, data)}</Badge>
                  {panel.length > 0 && <Badge tone="info">Panel principal: {panel.join(', ')}</Badge>}
                </div>
              </Card>
            )
          })}
        </div>
      )}
      {nuevo && <NuevoDashboard onClose={() => setNuevo(false)} onCrear={crear} />}
    </>
  )
}

function NuevoDashboard({ onClose, onCrear }) {
  const [nombre, setNombre] = useState('')
  const { usuario } = useApp()
  const plantillas = Object.entries(PLANTILLAS).filter(([, p]) => !p.perm || puede(usuario, p.perm))
  return (
    <Modal size="lg" title="Nuevo dashboard" onClose={onClose}>
      <div className="stack">
        <Card pad style={{ boxShadow: 'none' }}>
          <b>En blanco</b>
          <div className="row" style={{ marginTop: 10 }}>
            <Input placeholder="Nombre del dashboard" value={nombre} onChange={(e) => setNombre(e.target.value)} style={{ flex: 1 }} onKeyDown={(e) => e.key === 'Enter' && nombre.trim() && onCrear(null, nombre.trim())} />
            <Btn variant="primary" disabled={!nombre.trim()} onClick={() => onCrear(null, nombre.trim())}>Crear</Btn>
          </div>
        </Card>
        <div className="nav-title" style={{ padding: 0 }}>O partir de una plantilla</div>
        <div className="grid g2">
          {plantillas.map(([k, p]) => (
            <Card pad key={k} style={{ boxShadow: 'none', cursor: 'pointer' }} onClick={() => onCrear(k)}>
              <b>{p.nombre}</b><div className="muted small" style={{ marginTop: 4 }}>{p.descripcion}</div>
              <div className="small" style={{ marginTop: 8, color: 'var(--brand-text)' }}>{p.widgets.length} elementos · Usar plantilla →</div>
            </Card>
          ))}
        </div>
      </div>
    </Modal>
  )
}

// ---------------- Vista / edición ----------------
export function DashboardRuta() {
  const { id } = useParams()
  return <DashboardVista id={id} />
}

export function DashboardVista({ id, embebido }) {
  const { data, usuario, update, remove, add } = useApp()
  const nav = useNavigate()
  const toast = useToast()
  const d = data.dashboards.find((x) => x.id === id)
  const [editando, setEditando] = useState(() => !embebido && location.hash.includes('editar=1'))
  const [editW, setEditW] = useState(null)
  const [compartir, setCompartir] = useState(false)
  const [comoPanel, setComoPanel] = useState(false)
  const [sel, setSel] = useState({}) // { campo: [valores] } filtros por clic y por controles
  const [rango, setRango] = useState({}) // { campo: {desde, hasta} }
  if (!d || !Array.isArray(d.widgets)) return <Empty>Dashboard no encontrado.</Empty>
  if (d.widgets.some((w) => typeof w !== 'object')) d.widgets = d.widgets.filter((w) => w && typeof w === 'object')
  if (!puedeVer(d, usuario, data)) return <Empty>No tenés permiso para ver este dashboard.</Empty>
  const editable = puedeEditar(d, usuario)

  const filtrosExtra = [
    ...Object.entries(sel).filter(([, v]) => v?.length).map(([campo, valores]) => ({ campo, op: 'valores', valores })),
    ...Object.entries(rango).filter(([, r]) => r.desde || r.hasta).map(([campo, r]) => ({ campo, op: 'entre', valor: `${r.desde || ''};${r.hasta || ''}` })),
  ]
  const guardarWidgets = (widgets, msg) => update('dashboards', d.id, { widgets }, msg)
  const mover = (i, dir) => { const w = [...d.widgets]; const j = i + dir; if (j < 0 || j >= w.length) return; [w[i], w[j]] = [w[j], w[i]]; guardarWidgets(w) }
  const toggleSel = (campo, valor) => setSel((s) => { const act = s[campo] || []; const v = String(valor); return { ...s, [campo]: act.includes(v) ? act.filter((x) => x !== v) : [...act, v] } })
  const chips = [...Object.entries(sel).flatMap(([c, vs]) => (vs || []).map((v) => ({ c, v, quitar: () => toggleSel(c, v) }))), ...Object.entries(rango).filter(([, r]) => r.desde || r.hasta).map(([c, r]) => ({ c, v: `${r.desde || '…'} a ${r.hasta || '…'}`, quitar: () => setRango((x) => ({ ...x, [c]: {} })) }))]

  const duplicar = () => {
    const r = add('dashboards', { ...d, id: undefined, nombre: d.nombre + ' (copia)', usuarioId: usuario.id, visibilidad: { tipo: 'privado' }, editores: [], widgets: d.widgets.map((w) => ({ ...w, id: uid('w') })) }, 'Duplicación de dashboard')
    nav(`/dashboards/${r.id}`)
  }

  return (
    <>
      {!embebido ? (
        <PageHead crumbs={[{ label: 'Inicio', to: '/' }, { label: 'Dashboards', to: '/dashboards' }, { label: d.nombre }]} title={d.nombre} desc={d.descripcion}>
          {editando ? <>
            <Btn icon={Plus} onClick={() => setEditW({ id: uid('w'), tipo: 'barras', titulo: '', fuenteId: 'base:servicios', metricas: [{ agg: 'contar' }], filtros: [], ancho: 6, alto: 'm', _nuevo: true })}>Agregar gráfico</Btn>
            <Btn variant="primary" icon={Save} onClick={() => { setEditando(false); toast('Dashboard guardado.') }}>Listo</Btn>
          </> : <>
            {editable && <Btn icon={Pencil} onClick={() => setEditando(true)}>Editar</Btn>}
            {editable && <Btn icon={Share2} onClick={() => setCompartir(true)}>Compartir</Btn>}
            {usuario.rol === 'Administrador' && <Btn icon={Home} onClick={() => setComoPanel(true)}>Panel principal</Btn>}
            <Btn icon={Copy} onClick={duplicar}>Duplicar</Btn>
            <Btn icon={Printer} onClick={() => window.print()}>Imprimir / PDF</Btn>
          </>}
        </PageHead>
      ) : null}

      {editando && (
        <Card pad style={{ marginBottom: 16, borderColor: 'var(--brand)' }}>
          <div className="grid g2">
            <Field label="Nombre"><Input value={d.nombre} onChange={(e) => update('dashboards', d.id, { nombre: e.target.value })} /></Field>
            <Field label="Descripción"><Input value={d.descripcion || ''} onChange={(e) => update('dashboards', d.id, { descripcion: e.target.value })} /></Field>
          </div>
          <div className="row" style={{ marginTop: 12 }}>
            <span className="muted small grow">Modo edición: usá los botones de cada elemento para editarlo, moverlo o quitarlo. Los cambios se guardan solos.</span>
            <Btn size="sm" variant="danger" icon={Trash2} onClick={() => { if (confirm('¿Eliminar este dashboard?')) { remove('dashboards', d.id, 'Eliminación de dashboard'); nav('/dashboards') } }}>Eliminar dashboard</Btn>
          </div>
        </Card>
      )}

      {chips.length > 0 && (
        <div className="row no-print" style={{ marginBottom: 12, gap: 6 }}>
          <Filter size={15} className="muted" />
          {chips.map((ch) => <button key={ch.c + ch.v} className="btn sm" onClick={ch.quitar}><span className="muted">{ch.c}:</span> {ch.v} <X size={13} /></button>)}
          <Btn size="sm" variant="ghost" onClick={() => { setSel({}); setRango({}) }}>Limpiar filtros</Btn>
        </div>
      )}

      {!d.widgets.length ? <Card><Empty>Este dashboard está vacío. {editable && (editando ? 'Tocá «Agregar gráfico».' : 'Tocá «Editar» para agregar gráficos.')}</Empty></Card> : (
        <div className="dash-grid">
          {d.widgets.map((w, i) => (
            <WidgetCard key={w.id} w={w} editando={editando} filtrosExtra={filtrosExtra}
              seleccion={sel[w.dimension]} onSeleccion={w.granularidad || !w.dimension ? null : (v) => toggleSel(w.dimension, v)}
              sel={sel} setSel={setSel} rango={rango} setRango={setRango}
              onEditar={() => setEditW(w)} onIzq={() => mover(i, -1)} onDer={() => mover(i, 1)}
              onDuplicar={() => guardarWidgets([...d.widgets.slice(0, i + 1), { ...w, id: uid('w') }, ...d.widgets.slice(i + 1)])}
              onQuitar={() => guardarWidgets(d.widgets.filter((x) => x.id !== w.id), 'Edición de dashboard')} />
          ))}
        </div>
      )}

      {editW && <WidgetEditor w={editW} onClose={() => setEditW(null)} onGuardar={(w) => {
        const { _nuevo, ...limpio } = w
        guardarWidgets(_nuevo ? [...d.widgets, limpio] : d.widgets.map((x) => (x.id === w.id ? limpio : x)), 'Edición de dashboard')
        setEditW(null)
      }} />}
      {compartir && <CompartirModal d={d} onClose={() => setCompartir(false)} />}
      {comoPanel && <ComoPanelModal d={d} onClose={() => setComoPanel(false)} />}
    </>
  )
}

function WidgetCard({ w, editando, filtrosExtra, seleccion, onSeleccion, sel, setSel, rango, setRango, onEditar, onIzq, onDer, onDuplicar, onQuitar }) {
  const { data, usuario, empresa } = useApp()
  const fuente = obtenerFuente(data, w.fuenteId)
  const permitido = w.tipo === 'texto' || puedeVerFuente(fuente, usuario)
  const res = useMemo(() => (permitido && fuente && w.tipo !== 'texto' ? ejecutarFuente(data, fuente) : { filas: [] }), [data, fuente, permitido, w.tipo])
  const ancho = w.ancho || 6
  const sinMarco = w.tipo === 'texto' && !editando
  return (
    <div className={`dash-item w-${ancho}`}>
      <Card className={sinMarco ? '' : ''} style={sinMarco ? { background: 'transparent', border: 0, boxShadow: 'none' } : { height: '100%' }}>
        {(w.titulo || editando) && w.tipo !== 'texto' && (
          <div className="card-head" style={{ padding: '12px 16px' }}>
            <div className="grow" style={{ minWidth: 0 }}><h3 style={{ fontSize: 14 }}>{w.titulo || <span className="muted">(sin título)</span>}</h3>{w.subtitulo && <p>{w.subtitulo}</p>}</div>
          </div>
        )}
        <div style={{ padding: sinMarco ? '4px 2px' : '14px 16px' }}>
          {!permitido ? <Empty>No tenés permiso para ver estos datos.</Empty>
            : res.error && !res.filas.length ? <Empty>Error en la fuente: {res.error}</Empty>
            : w.tipo === 'filtro' ? <ControlLista w={w} filas={res.filas} sel={sel} setSel={setSel} />
            : w.tipo === 'filtroFecha' ? <ControlFecha w={w} rango={rango} setRango={setRango} />
            : <Grafico w={w} filas={res.filas} filtrosExtra={filtrosExtra} moneda={empresa.moneda} onSeleccion={onSeleccion} seleccion={seleccion} alto={ALTOS[w.alto || 'm']} />}
        </div>
        {editando && (
          <div className="row no-print" style={{ padding: '8px 12px', borderTop: '1px solid var(--border)', gap: 4, background: 'var(--surface-2)', borderRadius: '0 0 12px 12px' }}>
            <Btn size="sm" variant="primary" icon={Pencil} onClick={onEditar}>Editar</Btn>
            <span className="grow" />
            <Btn size="sm" variant="ghost" icon={ArrowLeft} onClick={onIzq} aria-label="Mover antes" />
            <Btn size="sm" variant="ghost" icon={ArrowRight} onClick={onDer} aria-label="Mover después" />
            <Btn size="sm" variant="ghost" icon={Copy} onClick={onDuplicar} aria-label="Duplicar" />
            <Btn size="sm" variant="ghost" icon={Trash2} onClick={onQuitar} aria-label="Quitar" />
          </div>
        )}
      </Card>
    </div>
  )
}

function ControlLista({ w, filas, sel, setSel }) {
  const valores = useMemo(() => [...new Set(filas.map((r) => String(agrupar(r[w.campo]))))].sort((a, b) => a.localeCompare(b, 'es')).slice(0, 60), [filas, w.campo])
  const act = sel[w.campo] || []
  if (!w.campo) return <span className="muted small">Elegí el campo a filtrar.</span>
  return (
    <div>
      <div className="small muted" style={{ marginBottom: 6 }}>{w.campo}</div>
      <div className="row" style={{ gap: 6 }}>
        {valores.map((v) => <button key={v} className={`btn sm ${act.includes(v) ? 'primary' : ''}`} onClick={() => setSel((s) => ({ ...s, [w.campo]: act.includes(v) ? act.filter((x) => x !== v) : [...act, v] }))}>{v}</button>)}
      </div>
    </div>
  )
}

function ControlFecha({ w, rango, setRango }) {
  const r = rango[w.campo] || {}
  const set = (p) => setRango((x) => ({ ...x, [w.campo]: { ...r, ...p } }))
  const atajo = (dias) => { const h = new Date(); const d = new Date(); d.setDate(h.getDate() - dias); set({ desde: d.toISOString().slice(0, 10), hasta: h.toISOString().slice(0, 10) }) }
  const mes = () => { const h = new Date(); set({ desde: `${h.toISOString().slice(0, 7)}-01`, hasta: h.toISOString().slice(0, 10) }) }
  const ano = () => { const h = new Date(); set({ desde: `${h.getFullYear()}-01-01`, hasta: h.toISOString().slice(0, 10) }) }
  if (!w.campo) return <span className="muted small">Elegí el campo de fecha.</span>
  return (
    <div className="row" style={{ alignItems: 'flex-end' }}>
      <Field label={`${w.campo} desde`}><Input type="date" value={r.desde || ''} onChange={(e) => set({ desde: e.target.value })} /></Field>
      <Field label="hasta"><Input type="date" value={r.hasta || ''} onChange={(e) => set({ hasta: e.target.value })} /></Field>
      <div className="row" style={{ gap: 4 }}>
        <Btn size="sm" onClick={() => atajo(7)}>7 días</Btn><Btn size="sm" onClick={() => atajo(30)}>30 días</Btn><Btn size="sm" onClick={mes}>Este mes</Btn><Btn size="sm" onClick={ano}>Este año</Btn>
        {(r.desde || r.hasta) && <Btn size="sm" variant="ghost" onClick={() => set({ desde: '', hasta: '' })}>Todo</Btn>}
      </div>
    </div>
  )
}

// ---------------- Editor de gráfico ----------------
function WidgetEditor({ w: inicial, onClose, onGuardar }) {
  const { data, usuario, empresa } = useApp()
  const [w, setW] = useState(inicial)
  const set = (p) => setW((x) => ({ ...x, ...p }))
  const fuentes = listarFuentes(data, usuario)
  const fuente = obtenerFuente(data, w.fuenteId)
  const campos = camposDe(data, fuente)
  const numericos = campos.filter((c) => ['numero', 'moneda'].includes(c.tipo))
  const campoTipo = (id) => campos.find((c) => c.id === id)?.tipo
  const res = useMemo(() => (fuente ? ejecutarFuente(data, fuente) : { filas: [] }), [data, fuente])
  const esGrafico = !['texto', 'filtro', 'filtroFecha'].includes(w.tipo)
  const usaDim = esGrafico && !['kpi', 'medidor'].includes(w.tipo)
  const metricas = w.metricas || []
  const setM = (i, p) => set({ metricas: metricas.map((m, j) => (j === i ? { ...m, ...p } : m)) })
  const filtros = w.filtros || []
  const setF = (i, p) => set({ filtros: filtros.map((f, j) => (j === i ? { ...f, ...p } : f)) })
  const grupos = [...new Set(TIPOS_GRAFICO.map((t) => t.grupo))]
  const optCampos = (lista) => lista.map((c) => ({ value: c.id, label: `${c.label}${c.calculado ? ' ƒ' : ''}` }))

  return (
    <Modal size="lg" title={inicial._nuevo ? 'Agregar gráfico' : 'Editar gráfico'} onClose={onClose} footer={<><Btn onClick={onClose}>Cancelar</Btn><Btn variant="primary" onClick={() => onGuardar(w)}>Guardar</Btn></>}>
      <div className="bi-editor">
        <div className="stack" style={{ gap: 14 }}>
          <div>
            <div className="nav-title" style={{ padding: '0 0 6px' }}>Tipo de visualización</div>
            {grupos.map((g) => (
              <div key={g} className="row" style={{ gap: 6, marginBottom: 6 }}>
                {TIPOS_GRAFICO.filter((t) => t.grupo === g).map((t) => { const I = ICONO[t.v]; return <button key={t.v} type="button" className={`btn sm ${w.tipo === t.v ? 'primary' : ''}`} onClick={() => set({ tipo: t.v })} title={t.l}><I />{t.l}</button> })}
              </div>
            ))}
          </div>
          {w.tipo === 'texto' ? <>
            <Field label="Texto"><Textarea value={w.texto || ''} onChange={(e) => set({ texto: e.target.value })} /></Field>
            <Field label="Tamaño"><Select value={w.tamano || 'normal'} onChange={(e) => set({ tamano: e.target.value })} options={[{ value: 'normal', label: 'Normal' }, { value: 'grande', label: 'Título grande' }]} /></Field>
          </> : <>
            <div className="grid g2">
              <Field label="Título"><Input value={w.titulo || ''} onChange={(e) => set({ titulo: e.target.value })} /></Field>
              <Field label="Subtítulo"><Input value={w.subtitulo || ''} onChange={(e) => set({ subtitulo: e.target.value })} /></Field>
            </div>
            <Field label="Fuente de datos" hint={<span>¿Necesitás mezclar tablas o crear campos calculados? <Link to="/dashboards/fuentes" onClick={onClose}>Crear una fuente</Link></span>}>
              <Select value={w.fuenteId || ''} onChange={(e) => set({ fuenteId: e.target.value, dimension: '', serie: '', campo: '', metricas: [{ agg: 'contar' }], filtros: [] })} options={fuentes.map((f) => ({ value: f.id, label: `${f.nombre}${f.sistema ? '' : ' (personalizada)'}` }))} />
            </Field>
            {(w.tipo === 'filtro' || w.tipo === 'filtroFecha') && (
              <Field label={w.tipo === 'filtro' ? 'Campo a filtrar' : 'Campo de fecha'} hint="Filtra todos los gráficos del dashboard que tengan un campo con ese nombre.">
                <Select placeholder="Seleccionar…" value={w.campo || ''} onChange={(e) => set({ campo: e.target.value })} options={optCampos(w.tipo === 'filtroFecha' ? campos.filter((c) => c.tipo === 'fecha') : campos.filter((c) => c.tipo !== 'moneda'))} />
              </Field>
            )}
            {usaDim && (
              <div className="grid g2">
                <Field label="Dimensión (eje / categorías)"><Select placeholder="(sin agrupar)" value={w.dimension || ''} onChange={(e) => set({ dimension: e.target.value, granularidad: campoTipo(e.target.value) === 'fecha' ? 'mes' : '' })} options={optCampos(campos)} /></Field>
                {campoTipo(w.dimension) === 'fecha'
                  ? <Field label="Agrupar fechas por"><Select value={w.granularidad || ''} onChange={(e) => set({ granularidad: e.target.value })} options={GRANULARIDADES.map((g) => ({ value: g.v, label: g.l }))} /></Field>
                  : <div />}
                {!['torta', 'dona', 'tabla'].includes(w.tipo) && <Field label="Desglose / serie (opcional)" hint="Divide cada barra o línea por este campo."><Select placeholder="(ninguno)" value={w.serie || ''} onChange={(e) => set({ serie: e.target.value, granularidadSerie: campoTipo(e.target.value) === 'fecha' ? 'mes' : '' })} options={optCampos(campos.filter((c) => c.id !== w.dimension))} /></Field>}
              </div>
            )}
            {esGrafico && (
              <div>
                <div className="row"><b className="grow">Métricas (valores)</b><Btn size="sm" icon={Plus} onClick={() => set({ metricas: [...metricas, { agg: 'suma', campo: numericos[0]?.id || '' }] })}>Agregar</Btn></div>
                {w.serie && metricas.length > 1 && <div className="hint small muted">Con desglose se usa solo la primera métrica.</div>}
                {['kpi', 'medidor'].includes(w.tipo) && metricas.length > 1 && <div className="hint small muted">El número grande es la primera métrica; las demás se muestran debajo.</div>}
                {metricas.map((m, i) => (
                  <div key={i} className="bi-metrica">
                    <Select value={m.agg} onChange={(e) => setM(i, { agg: e.target.value })} options={AGREGACIONES.map((a) => ({ value: a.v, label: a.l }))} />
                    {m.agg === 'formula'
                      ? <Input placeholder="Ej.: [Suma de Importe total] / [Cantidad]" value={m.formula || ''} onChange={(e) => setM(i, { formula: e.target.value })} />
                      : m.agg !== 'contar' ? <Select placeholder="Campo…" value={m.campo || ''} onChange={(e) => setM(i, { campo: e.target.value })} options={optCampos(m.agg === 'distintos' ? campos : numericos)} /> : <span className="muted small" style={{ alignSelf: 'center' }}>de registros</span>}
                    <Input placeholder={etiquetaMetrica(m)} value={m.nombre || ''} onChange={(e) => setM(i, { nombre: e.target.value })} title="Nombre de la métrica" />
                    <button className="icon-btn" onClick={() => set({ metricas: metricas.filter((_, j) => j !== i) })} aria-label="Quitar"><Trash2 /></button>
                  </div>
                ))}
                {metricas.some((m) => m.agg === 'formula') && <div className="hint small muted" style={{ marginTop: 4 }}>En una fórmula usá los nombres de las otras métricas entre corchetes: {metricas.filter((m) => m.agg !== 'formula').map((m) => `[${etiquetaMetrica(m)}]`).join(', ')}</div>}
              </div>
            )}
            {esGrafico && (
              <div>
                <div className="row"><b className="grow">Filtros de este gráfico</b><Btn size="sm" icon={Plus} onClick={() => set({ filtros: [...filtros, { campo: campos[0]?.id || '', op: '=', valor: '' }] })}>Agregar</Btn></div>
                {filtros.map((f, i) => (
                  <div key={i} className="bi-metrica">
                    <Select value={f.campo} onChange={(e) => setF(i, { campo: e.target.value })} options={optCampos(campos)} />
                    <Select value={f.op} onChange={(e) => setF(i, { op: e.target.value })} options={OPERADORES.map((o) => ({ value: o.v, label: o.l }))} />
                    {['vacio', 'novacio', 'estemes', 'esteano'].includes(f.op) ? <span /> : <Input value={f.valor || ''} onChange={(e) => setF(i, { valor: e.target.value })} placeholder={f.op === 'ultimos' ? '30' : f.op === 'entre' ? '2026-01-01;2026-12-31' : 'valor'} />}
                    <button className="icon-btn" onClick={() => set({ filtros: filtros.filter((_, j) => j !== i) })} aria-label="Quitar"><Trash2 /></button>
                  </div>
                ))}
              </div>
            )}
            {esGrafico && (
              <div className="grid g3">
                {usaDim && <Field label="Ordenar por"><Select value={`${w.orden?.por || ''}|${w.orden?.dir || ''}`} onChange={(e) => { const [por, dir] = e.target.value.split('|'); set({ orden: por ? { por, dir } : null }) }} options={[{ value: '|', label: 'Automático' }, { value: 'valor|desc', label: 'Mayor valor primero' }, { value: 'valor|asc', label: 'Menor valor primero' }, { value: 'dimension|asc', label: 'Categoría A→Z / fecha ↑' }, { value: 'dimension|desc', label: 'Categoría Z→A / fecha ↓' }]} /></Field>}
                {usaDim && <Field label="Mostrar solo los primeros"><Input type="number" min="0" placeholder="Todos" value={w.limite || ''} onChange={(e) => set({ limite: e.target.value })} /></Field>}
                <Field label="Formato"><Select value={w.formato || ''} onChange={(e) => set({ formato: e.target.value })} options={[{ value: '', label: 'Número' }, { value: 'moneda', label: `Moneda (${empresa.moneda})` }, { value: 'porcentaje', label: 'Porcentaje (0,25 = 25%)' }, { value: 'compacto', label: 'Compacto (1,2 M)' }]} /></Field>
                <Field label="Decimales"><Input type="number" min="0" max="4" placeholder="Auto" value={w.decimales ?? ''} onChange={(e) => set({ decimales: e.target.value === '' ? undefined : Number(e.target.value) })} /></Field>
                {w.tipo === 'medidor' && <Field label="Meta"><Input type="number" value={w.meta || ''} onChange={(e) => set({ meta: e.target.value })} /></Field>}
                {w.tipo === 'area' && <Field label="Series"><label className="check" style={{ height: 38 }}><input type="checkbox" checked={!!w.apilar} onChange={(e) => set({ apilar: e.target.checked })} />Apiladas</label></Field>}
              </div>
            )}
          </>}
          <div className="grid g2">
            <Field label="Ancho"><div className="row" style={{ gap: 4 }}>{ANCHOS.map((a) => <button key={a.v} type="button" className={`btn sm ${(w.ancho || 6) === a.v ? 'primary' : ''}`} onClick={() => set({ ancho: a.v })}>{a.l}</button>)}</div></Field>
            {esGrafico && <Field label="Alto"><div className="row" style={{ gap: 4 }}>{[['s', 'Bajo'], ['m', 'Medio'], ['l', 'Alto']].map(([k, l]) => <button key={k} type="button" className={`btn sm ${(w.alto || 'm') === k ? 'primary' : ''}`} onClick={() => set({ alto: k })}>{l}</button>)}</div></Field>}
          </div>
        </div>
        <div className="bi-preview">
          <div className="nav-title" style={{ padding: '0 0 6px' }}>Vista previa</div>
          <Card pad style={{ boxShadow: 'none' }}>
            {w.titulo && <b style={{ display: 'block', marginBottom: 8 }}>{w.titulo}</b>}
            {w.tipo === 'filtro' ? <ControlLista w={w} filas={res.filas} sel={{}} setSel={() => {}} />
              : w.tipo === 'filtroFecha' ? <ControlFecha w={w} rango={{}} setRango={() => {}} />
              : <Grafico w={w} filas={res.filas} moneda={empresa.moneda} alto={ALTOS[w.alto || 'm']} />}
          </Card>
          {res.error && <div className="small" style={{ color: 'var(--critical)', marginTop: 6 }}>{res.error}</div>}
          {esGrafico && <div className="small muted" style={{ marginTop: 6 }}>{res.filas.length} registros en la fuente.</div>}
        </div>
      </div>
    </Modal>
  )
}

// ---------------- Compartir ----------------
function CompartirModal({ d, onClose }) {
  const { data, update, usuario } = useApp()
  const toast = useToast()
  const [v, setV] = useState(d.visibilidad || { tipo: d.compartido ? 'todos' : 'privado', roles: [], usuarios: [] })
  const [editores, setEditores] = useState(d.editores || [])
  const toggle = (lista, x) => (lista.includes(x) ? lista.filter((y) => y !== x) : [...lista, x])
  const otros = data.usuarios.filter((u) => u.activo && u.id !== d.usuarioId)
  return (
    <Modal title="Compartir dashboard" onClose={onClose} footer={<><Btn onClick={onClose}>Cancelar</Btn><Btn variant="primary" onClick={() => { update('dashboards', d.id, { visibilidad: v, editores, compartido: v.tipo === 'todos' }, 'Cambio de permisos de dashboard', `Ve: ${v.tipo}`); toast('Permisos actualizados.'); onClose() }}>Guardar</Btn></>}>
      <div className="stack">
        <Field label="¿Quién puede verlo?">
          <Select value={v.tipo} onChange={(e) => setV({ ...v, tipo: e.target.value })} options={[{ value: 'privado', label: 'Solo yo (y administradores)' }, { value: 'todos', label: 'Todos los usuarios' }, { value: 'roles', label: 'Algunos roles' }, { value: 'usuarios', label: 'Algunas personas' }]} />
        </Field>
        {v.tipo === 'roles' && <div className="row">{ROLES.map((r) => <label key={r} className="check"><input type="checkbox" checked={(v.roles || []).includes(r)} onChange={() => setV({ ...v, roles: toggle(v.roles || [], r) })} />{r}</label>)}</div>}
        {v.tipo === 'usuarios' && <div className="stack" style={{ gap: 6 }}>{otros.map((u) => <label key={u.id} className="check"><input type="checkbox" checked={(v.usuarios || []).includes(u.id)} onChange={() => setV({ ...v, usuarios: toggle(v.usuarios || [], u.id) })} />{u.nombre} <span className="muted small">· {u.rol}</span></label>)}</div>}
        {(d.usuarioId === usuario.id || usuario.rol === 'Administrador') && <>
          <hr className="sep" style={{ margin: 0 }} />
          <Field label="¿Quién más puede editarlo?" hint="Los administradores siempre pueden.">
            <div className="stack" style={{ gap: 6 }}>{otros.map((u) => <label key={u.id} className="check"><input type="checkbox" checked={editores.includes(u.id)} onChange={() => setEditores(toggle(editores, u.id))} />{u.nombre}</label>)}</div>
          </Field>
        </>}
        <div className="small muted">Aunque el dashboard sea visible, cada persona solo ve los gráficos de datos que su rol le permite (por ejemplo, un técnico no ve la facturación).</div>
      </div>
    </Modal>
  )
}

// ---------------- Definir como panel principal ----------------
function ComoPanelModal({ d, onClose }) {
  const { data, add, update } = useApp()
  const toast = useToast()
  const pc = panelesConfig(data)
  const [todos, setTodos] = useState(pc.todos === d.id)
  const [roles, setRoles] = useState(ROLES.filter((r) => pc.roles?.[r] === d.id))
  const [usuarios, setUsuarios] = useState(Object.entries(pc.usuarios || {}).filter(([, v]) => v === d.id).map(([u]) => u))
  const guardar = () => {
    const nuevo = { todos: todos ? d.id : pc.todos === d.id ? '' : pc.todos, roles: { ...(pc.roles || {}) }, usuarios: { ...(pc.usuarios || {}) } }
    for (const r of ROLES) { if (roles.includes(r)) nuevo.roles[r] = d.id; else if (nuevo.roles[r] === d.id) delete nuevo.roles[r] }
    for (const u of data.usuarios) { if (usuarios.includes(u.id)) nuevo.usuarios[u.id] = d.id; else if (nuevo.usuarios[u.id] === d.id) delete nuevo.usuarios[u.id] }
    if (data.config.some((c) => c.id === 'paneles')) update('config', 'paneles', nuevo, 'Cambio de panel principal', d.nombre)
    else add('config', { id: 'paneles', ...nuevo }, 'Cambio de panel principal')
    toast('Panel principal actualizado.')
    onClose()
  }
  const toggle = (l, x, s) => s(l.includes(x) ? l.filter((y) => y !== x) : [...l, x])
  return (
    <Modal title={`Usar «${d.nombre}» como panel principal`} onClose={onClose} footer={<><Btn onClick={onClose}>Cancelar</Btn><Btn variant="primary" onClick={guardar}>Guardar</Btn></>}>
      <div className="stack">
        <p className="muted small" style={{ margin: 0 }}>Es lo primero que ve cada persona al entrar. Si alguien tiene un panel asignado por persona, ese manda; si no, el de su rol; si no, el de todos. Siempre puede volver al panel estándar.</p>
        <label className="check"><input type="checkbox" checked={todos} onChange={(e) => setTodos(e.target.checked)} /><b>Todos los usuarios</b></label>
        <Field label="Por rol"><div className="row">{ROLES.map((r) => <label key={r} className="check"><input type="checkbox" checked={roles.includes(r)} onChange={() => toggle(roles, r, setRoles)} />{r}{pc.roles?.[r] && pc.roles[r] !== d.id && <span className="muted small">(tiene otro)</span>}</label>)}</div></Field>
        <Field label="Por persona"><div className="stack" style={{ gap: 6 }}>{data.usuarios.filter((u) => u.activo).map((u) => <label key={u.id} className="check"><input type="checkbox" checked={usuarios.includes(u.id)} onChange={() => toggle(usuarios, u.id, setUsuarios)} />{u.nombre} <span className="muted small">· {u.rol}{pc.usuarios?.[u.id] && pc.usuarios[u.id] !== d.id ? ' (tiene otro)' : ''}</span></label>)}</div></Field>
      </div>
    </Modal>
  )
}

export function PanelesPrincipales() {
  const { data, usuario, add, update } = useApp()
  const toast = useToast()
  const pc = panelesConfig(data)
  if (usuario.rol !== 'Administrador') return <Empty>Solo un administrador puede definir los paneles principales.</Empty>
  const opts = data.dashboards.filter((d) => Array.isArray(d.widgets)).map((d) => ({ value: d.id, label: d.nombre }))
  const guardar = (patch) => {
    const nuevo = { ...pc, ...patch }
    if (data.config.some((c) => c.id === 'paneles')) update('config', 'paneles', nuevo, 'Cambio de panel principal')
    else add('config', { ...nuevo, id: 'paneles' }, 'Cambio de panel principal')
    toast('Guardado.')
  }
  return (
    <>
      <PageHead crumbs={[{ label: 'Inicio', to: '/' }, { label: 'Dashboards', to: '/dashboards' }, { label: 'Paneles principales' }]} title="Paneles principales" desc="Elegí qué dashboard ve cada persona al entrar al sistema. Prioridad: persona → rol → todos → panel estándar." />
      <div className="stack">
        <Card pad>
          <Field label="Para todos los usuarios"><Select placeholder="Panel estándar del sistema" value={pc.todos || ''} onChange={(e) => guardar({ todos: e.target.value })} options={opts} /></Field>
        </Card>
        <Card pad>
          <b>Por rol</b>
          <div className="grid g2" style={{ marginTop: 10 }}>
            {ROLES.map((r) => <Field key={r} label={r}><Select placeholder="(usa el de todos)" value={pc.roles?.[r] || ''} onChange={(e) => guardar({ roles: { ...(pc.roles || {}), [r]: e.target.value } })} options={opts} /></Field>)}
          </div>
        </Card>
        <Card pad>
          <b>Por persona</b>
          <div className="grid g2" style={{ marginTop: 10 }}>
            {data.usuarios.filter((u) => u.activo).map((u) => <Field key={u.id} label={`${u.nombre} · ${u.rol}`}><Select placeholder="(usa el de su rol)" value={pc.usuarios?.[u.id] || ''} onChange={(e) => guardar({ usuarios: { ...(pc.usuarios || {}), [u.id]: e.target.value } })} options={opts} /></Field>)}
          </div>
        </Card>
      </div>
    </>
  )
}

export { Eye }
