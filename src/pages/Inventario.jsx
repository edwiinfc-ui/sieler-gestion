import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Plus, Pencil, PackagePlus, PackageMinus, SlidersHorizontal, FileText, Power } from 'lucide-react'
import { useApp } from '../lib/store'
import { conStock, stockDe, puede, nombre, veTodo } from '../lib/domain'
import { CATEGORIAS, UNIDADES, REGLAS } from '../lib/catalogs'
import { fmtMoney, fmtNum, fmtDate, hoy, matches, nextCode, erroresNumeros } from '../lib/utils'
import { nuevoPDF } from '../lib/export'
import { Badge, Btn, Card, CardHead, DataTable, Empty, Field, Input, Modal, PageHead, Select, Textarea, useForm, useToast } from '../components/ui'

const nivelBadge = (m) => <Badge>{m.nivel}</Badge>
const CRUMB = [{ label: 'Inicio', to: '/' }, { label: 'Inventario' }]

// ---------------- Materiales ----------------
export function Materiales({ soloCriticos }) {
  const { data, usuario, empresa } = useApp()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [niv, setNiv] = useState('')
  const [inact, setInact] = useState(false)
  const rows = useMemo(() => conStock(data).filter((m) =>
    (inact || m.activo !== false) && matches(q, m.nombre, m.codigo, m.marca, m.modelo, m.ubicacion) && (!cat || m.categoria === cat) &&
    (soloCriticos ? m.nivel !== 'Normal' : !niv || m.nivel === niv)), [data, q, cat, niv, inact, soloCriticos])
  const editar = puede(usuario, 'materiales')
  return (
    <>
      <PageHead crumbs={[...CRUMB, { label: soloCriticos ? 'Materiales críticos' : 'Materiales' }]}
        title={soloCriticos ? 'Materiales críticos' : 'Materiales'}
        desc={soloCriticos ? 'Materiales agotados, por debajo del mínimo o cerca de alcanzarlo. Reponé antes de que frenen una obra.' : 'Catálogo de materiales con existencia física, reservada y disponible.'}>
        {editar && !soloCriticos && <Btn variant="primary" icon={Plus} to="/inventario/materiales/nuevo">Nuevo material</Btn>}
      </PageHead>
      <Card>
        <div className="toolbar">
          <Field label="Buscar" className="grow"><Input type="search" placeholder="Nombre, código, marca, ubicación…" value={q} onChange={(e) => setQ(e.target.value)} /></Field>
          <Field label="Categoría"><Select placeholder="Todas" value={cat} onChange={(e) => setCat(e.target.value)} options={CATEGORIAS.map((c) => c.nombre)} /></Field>
          {!soloCriticos && <Field label="Nivel de stock"><Select placeholder="Todos" value={niv} onChange={(e) => setNiv(e.target.value)} options={['Normal', 'Atención', 'Crítico', 'Agotado']} /></Field>}
          {!soloCriticos && <label className="check small" style={{ height: 38 }}><input type="checkbox" checked={inact} onChange={(e) => setInact(e.target.checked)} />Ver inactivos</label>}
        </div>
        <DataTable exportTitle={soloCriticos ? 'Materiales críticos' : 'Materiales'} rows={rows} onRow={(r) => nav(`/inventario/materiales/${r.id}`)}
          empty={data.materiales.length ? 'No hay materiales con esos filtros.' : 'Todavía no hay materiales. Presioná «Nuevo material» para cargar el primero.'}
          initialSort={{ key: 'codigo', dir: 'asc' }}
          columns={[
            { key: 'codigo', label: 'Código' },
            { key: 'nombre', label: 'Material', primary: true, render: (r) => <span>{r.nombre}{r.activo === false && <> <Badge tone="neutral">Inactivo</Badge></>}</span>, value: (r) => r.nombre },
            { key: 'categoria', label: 'Categoría' },
            { key: 'fisico', label: 'Físico', right: true, value: (r) => r.fisico, render: (r) => `${fmtNum(r.fisico)} ${r.unidad || ''}` },
            { key: 'reservado', label: 'Reservado', right: true, value: (r) => r.reservado, render: (r) => fmtNum(r.reservado) },
            { key: 'disponible', label: 'Disponible', right: true, value: (r) => r.disponible, render: (r) => <b>{fmtNum(r.disponible)}</b> },
            { key: 'existenciaMinima', label: 'Mínimo', right: true, value: (r) => Number(r.existenciaMinima || 0) },
            { key: 'valor', label: 'Valor', right: true, value: (r) => r.valor, render: (r) => fmtMoney(r.valor, empresa.moneda) },
            { key: 'nivel', label: 'Estado', render: nivelBadge },
          ]} />
      </Card>
    </>
  )
}
export const Criticos = () => <Materiales soloCriticos />

export function MaterialForm() {
  const { id } = useParams()
  const { data, add, update, empresa } = useApp()
  const nav = useNavigate()
  const toast = useToast()
  const actual = data.materiales.find((m) => m.id === id)
  const f = useForm({ ...{ nombre: '', descripcion: '', categoria: '', subcategoria: '', unidad: 'Unidad', proveedorId: '', marca: '', modelo: '', stockInicial: '', existenciaMinima: empresa.stockMinimoDefault ?? '', existenciaMaxima: '', valorUnitario: '', ubicacion: '', observaciones: '', activo: true }, ...(actual || {}) })
  const subcats = CATEGORIAS.find((c) => c.nombre === f.v.categoria)?.subcategorias || []
  const guardar = () => {
    if (!f.validar({ nombre: 'El nombre es obligatorio.', categoria: 'Seleccione una categoría.', unidad: 'Seleccione la unidad de medida.' })) return
    const eN = erroresNumeros(f.v, { stockInicial: { min: 0 }, existenciaMinima: { min: 0 }, existenciaMaxima: { min: 0 }, valorUnitario: { min: 0 } })
    if (eN) return f.setErrs(eN)
    if (f.v.existenciaMaxima !== '' && f.v.existenciaMinima !== '' && Number(f.v.existenciaMaxima) < Number(f.v.existenciaMinima)) return f.setErrs({ existenciaMaxima: 'No puede ser menor que la existencia mínima.' })
    const num = (x) => (x === '' || x === undefined ? '' : Number(x))
    const v = { ...f.v, stockInicial: num(f.v.stockInicial) || 0, existenciaMinima: num(f.v.existenciaMinima), existenciaMaxima: num(f.v.existenciaMaxima), valorUnitario: num(f.v.valorUnitario) || 0 }
    if (actual) {
      update('materiales', id, v, 'Edición de material')
      toast('Material actualizado.')
      nav(`/inventario/materiales/${id}`)
    } else {
      const sigla = CATEGORIAS.find((c) => c.nombre === v.categoria)?.sigla || 'MT'
      const r = add('materiales', { ...v, codigo: nextCode(data.materiales, `${sigla}-`) }, 'Alta de material')
      toast(`Material ${r.codigo} creado.`)
      nav(`/inventario/materiales/${r.id}`)
    }
  }
  return (
    <>
      <PageHead crumbs={[...CRUMB, { label: 'Materiales', to: '/inventario/materiales' }, { label: actual ? 'Editar' : 'Nuevo' }]} title={actual ? `Editar ${actual.codigo}` : 'Nuevo material'} desc="El código se asigna automáticamente según la categoría." />
      <Card pad>
        <div className="grid g2">
          <Field label="Nombre" req err={f.errs.nombre} className="span2"><Input value={f.v.nombre} onChange={f.set('nombre')} invalid={f.errs.nombre} /></Field>
          <Field label="Descripción" hint="Detalle técnico breve (marca, especificación, uso)." className="span2"><Textarea value={f.v.descripcion} onChange={f.set('descripcion')} /></Field>
          <Field label="Categoría" req err={f.errs.categoria}><Select placeholder="Seleccionar…" value={f.v.categoria} onChange={(e) => { const cm = CATEGORIAS.find((c) => c.nombre === e.target.value)?.minimo; f.setV({ ...f.v, categoria: e.target.value, subcategoria: '', existenciaMinima: !actual && cm !== '' && cm !== undefined ? cm : f.v.existenciaMinima }) }} options={CATEGORIAS.map((c) => c.nombre)} invalid={f.errs.categoria} /></Field>
          <Field label="Subcategoría"><Select placeholder="Seleccionar…" value={f.v.subcategoria} onChange={f.set('subcategoria')} options={subcats} /></Field>
          <Field label="Unidad de medida" req err={f.errs.unidad}><Select placeholder="Seleccionar…" value={f.v.unidad} onChange={f.set('unidad')} options={UNIDADES} /></Field>
          <Field label="Proveedor habitual"><Select placeholder="Sin asignar" value={f.v.proveedorId} onChange={f.set('proveedorId')} options={data.proveedores.map((p) => ({ value: p.id, label: p.nombre }))} /></Field>
          <Field label="Marca"><Input value={f.v.marca} onChange={f.set('marca')} /></Field>
          <Field label="Modelo"><Input value={f.v.modelo} onChange={f.set('modelo')} /></Field>
          <Field label={actual ? 'Existencia inicial' : 'Existencia física actual'} hint={actual ? 'Stock con el que se dio de alta. Para corregir el stock usá «Ajuste».' : 'Cantidad que hay hoy en depósito.'} err={f.errs.stockInicial}><Input type="number" min="0" inputMode="decimal" value={f.v.stockInicial} onChange={f.set('stockInicial')} readOnly={!!actual} /></Field>
          <Field label="Existencia mínima" hint="Al llegar a este valor el sistema genera una alerta." err={f.errs.existenciaMinima}><Input type="number" min="0" inputMode="decimal" value={f.v.existenciaMinima} onChange={f.set('existenciaMinima')} /></Field>
          <Field label="Existencia máxima" hint="Tope de referencia para planificar compras." err={f.errs.existenciaMaxima}><Input type="number" min="0" inputMode="decimal" value={f.v.existenciaMaxima} onChange={f.set('existenciaMaxima')} /></Field>
          <Field label={`Valor unitario (${empresa.moneda})`} err={f.errs.valorUnitario}><Input type="number" min="0" inputMode="decimal" value={f.v.valorUnitario} onChange={f.set('valorUnitario')} /></Field>
          <Field label="Ubicación en depósito" hint="Ej.: Depósito A - Estantería 2."><Input value={f.v.ubicacion} onChange={f.set('ubicacion')} /></Field>
          <Field label="Observaciones" className="span2"><Textarea value={f.v.observaciones} onChange={f.set('observaciones')} /></Field>
        </div>
        <div className="row" style={{ marginTop: 18 }}><Btn variant="primary" onClick={guardar}>Guardar</Btn><Btn onClick={() => nav(-1)}>Cancelar</Btn></div>
      </Card>
    </>
  )
}

export function MaterialDetalle() {
  const { id } = useParams()
  const { data, usuario, update, empresa } = useApp()
  const nav = useNavigate()
  const [mov, setMov] = useState(null)
  const m = data.materiales.find((x) => x.id === id)
  if (!m) return <Empty>Material no encontrado.</Empty>
  const st = stockDe(m, data.movimientos, data.reservas)
  const movs = data.movimientos.filter((x) => x.materialId === id).sort((a, b) => String(b.fecha + b.creadoEn).localeCompare(a.fecha + a.creadoEn))
  const res = data.reservas.filter((r) => r.materialId === id && r.estado === 'Activa')
  const gest = puede(usuario, 'inventario.movimientos')
  return (
    <>
      <PageHead crumbs={[...CRUMB, { label: 'Materiales', to: '/inventario/materiales' }, { label: m.codigo }]} title={m.nombre} desc={`${m.codigo} · ${m.categoria}${m.subcategoria ? ' › ' + m.subcategoria : ''}`}>
        {gest && <><Btn icon={PackagePlus} onClick={() => setMov('Entrada')}>Entrada</Btn><Btn icon={PackageMinus} onClick={() => setMov('Salida')}>Salida</Btn><Btn icon={SlidersHorizontal} onClick={() => setMov('Ajuste')}>Ajuste</Btn></>}
        {puede(usuario, 'materiales') && <Btn icon={Pencil} to={`/inventario/materiales/${id}/editar`}>Editar</Btn>}
        {puede(usuario, 'materiales') && <Btn icon={Power} onClick={() => update('materiales', id, { activo: m.activo === false }, m.activo === false ? 'Reactivación de material' : 'Desactivación de material')}>{m.activo === false ? 'Reactivar' : 'Desactivar'}</Btn>}
      </PageHead>
      <div className="stack">
        <div className="grid g4">
          <Card className="kpi"><div className="lbl">Existencia física</div><div className="val mono">{fmtNum(st.fisico)}</div><div className="sub">{m.unidad}</div></Card>
          <Card className="kpi neutral"><div className="lbl">Reservado</div><div className="val mono">{fmtNum(st.reservado)}</div></Card>
          <Card className={`kpi ${st.nivel === 'Normal' ? 'good' : st.nivel === 'Atención' ? 'warning' : 'critical'}`}><div className="lbl">Disponible</div><div className="val mono">{fmtNum(st.disponible)}</div><div className="sub">{st.nivel} · mínimo {m.existenciaMinima || 0}</div></Card>
          <Card className="kpi"><div className="lbl">Valor en stock</div><div className="val mono" style={{ fontSize: 22 }}>{fmtMoney(st.valor, empresa.moneda)}</div><div className="sub">{fmtMoney(m.valorUnitario, empresa.moneda)} c/u</div></Card>
        </div>
        <Card pad>
          <div className="dl">
            <div><span>Marca / modelo</span><b>{[m.marca, m.modelo].filter(Boolean).join(' · ') || '—'}</b></div>
            <div><span>Proveedor habitual</span><b>{nombre(data.proveedores, m.proveedorId)}</b></div>
            <div><span>Ubicación</span><b>{m.ubicacion || '—'}</b></div>
            <div><span>Existencia máxima</span><b>{m.existenciaMaxima || '—'}</b></div>
            <div style={{ gridColumn: '1/-1' }}><span>Descripción</span><b>{m.descripcion || '—'}</b></div>
          </div>
        </Card>
        {res.length > 0 && <Card><CardHead title="Reservas activas" /><DataTable rows={res} columns={[
          { key: 'destino', label: 'Para', primary: true, value: (r) => r.proyectoId ? nombre(data.proyectos, r.proyectoId) : nombre(data.servicios, r.servicioId, 'codigo') },
          { key: 'cantidad', label: 'Cantidad', right: true }, { key: 'fecha', label: 'Fecha', render: (r) => fmtDate(r.fecha) }]} /></Card>}
        <Card><CardHead title="Movimientos" sub="Entradas, salidas, devoluciones y ajustes de este material." />
          <TablaMovimientos movs={movs} onRow={(r) => r.servicioId && nav(`/servicios/${r.servicioId}`)} />
        </Card>
      </div>
      {mov && <MovimientoModal tipo={mov} materialId={id} onClose={() => setMov(null)} />}
    </>
  )
}

function TablaMovimientos({ movs, exportTitle, onRow }) {
  const { data } = useApp()
  return <DataTable rows={movs} exportTitle={exportTitle} onRow={onRow} empty="Sin movimientos registrados." columns={[
    { key: 'fecha', label: 'Fecha', render: (r) => fmtDate(r.fecha), value: (r) => r.fecha },
    { key: 'material', label: 'Material', primary: true, value: (r) => nombre(data.materiales, r.materialId) },
    { key: 'tipo', label: 'Tipo', render: (r) => <Badge tone={r.tipo === 'Entrada' || r.tipo === 'Devolución' ? 'good' : r.tipo === 'Salida' ? 'warning' : 'neutral'}>{r.tipo}</Badge>, value: (r) => r.tipo },
    { key: 'cantidad', label: 'Cantidad', right: true, value: (r) => Number(r.cantidad) },
    { key: 'ref', label: 'Referencia', value: (r) => [r.proveedorId && nombre(data.proveedores, r.proveedorId), r.comprobante, r.proyectoId && nombre(data.proyectos, r.proyectoId, 'codigo'), r.servicioId && nombre(data.servicios, r.servicioId, 'codigo')].filter(Boolean).join(' · ') || '—' },
    { key: 'motivo', label: 'Motivo' },
    { key: 'usuario', label: 'Registró', value: (r) => nombre(data.usuarios, r.creadoPor) },
  ]} />
}

// Modal de movimiento (Entrada / Salida / Devolución / Ajuste)
export function MovimientoModal({ tipo: tipoInicial, materialId, servicioId, proyectoId, onClose }) {
  const { data, usuario, add, update } = useApp()
  const toast = useToast()
  const f = useForm({ tipo: tipoInicial, materialId: materialId || '', cantidad: '', fecha: hoy(), proveedorId: '', comprobante: '', valorUnitario: '', proyectoId: proyectoId || '', servicioId: servicioId || '', motivo: '', observaciones: '' })
  const mat = data.materiales.find((m) => m.id === f.v.materialId)
  const st = mat ? stockDe(mat, data.movimientos, data.reservas) : null
  const tecnico = !veTodo(usuario)
  const servicios = data.servicios.filter((s) => !['Cancelado'].includes(s.estado) && (!tecnico || s.tecnicoId === usuario.id))
  const guardar = () => {
    if (!f.validar({ materialId: 'Seleccione un material.', cantidad: 'Indique la cantidad.', fecha: 'Indique la fecha.', ...(f.v.tipo === 'Ajuste' ? { motivo: 'Indique el motivo del ajuste.' } : {}) })) return
    const c = Number(f.v.cantidad)
    if (!Number.isFinite(c) || !c || (f.v.tipo !== 'Ajuste' && c < 0)) return f.setErrs({ cantidad: f.v.tipo === 'Ajuste' ? 'Poné una cantidad distinta de 0 (negativa para restar).' : 'La cantidad tiene que ser mayor que 0.' })
    if (f.v.tipo === 'Entrada' && f.v.valorUnitario !== '' && !(Number(f.v.valorUnitario) >= 0)) return f.setErrs({ valorUnitario: 'El valor no puede ser negativo.' })
    if (f.v.tipo === 'Salida' && st && c > st.fisico && !REGLAS.permitirSalidaSinStock) return f.setErrs({ cantidad: `No hay stock suficiente (físico: ${st.fisico}).` })
    const rec = { ...f.v, cantidad: c }
    if (f.v.tipo !== 'Entrada') { delete rec.proveedorId; delete rec.valorUnitario }
    add('movimientos', rec, `${f.v.tipo} de material`)
    if (f.v.tipo === 'Entrada' && f.v.valorUnitario) update('materiales', f.v.materialId, { valorUnitario: Number(f.v.valorUnitario) })
    toast(`${f.v.tipo} registrada.`)
    onClose()
  }
  const t = f.v.tipo
  return (
    <Modal title={`Registrar ${t.toLowerCase()}`} onClose={onClose} footer={<><Btn onClick={onClose}>Cancelar</Btn><Btn variant="primary" onClick={guardar}>Guardar</Btn></>}>
      <div className="grid g2">
        {!tecnico && !tipoInicial && <Field label="Tipo" className="span2"><Select value={t} onChange={f.set('tipo')} options={['Entrada', 'Salida', 'Devolución', 'Ajuste']} /></Field>}
        <Field label="Material" req err={f.errs.materialId} className="span2">
          <Select placeholder="Seleccionar…" value={f.v.materialId} onChange={f.set('materialId')} invalid={f.errs.materialId}
            options={data.materiales.filter((m) => m.activo !== false).map((m) => ({ value: m.id, label: `${m.codigo} · ${m.nombre}` }))} />
          {st && <span className="hint">Físico {fmtNum(st.fisico)} · Disponible {fmtNum(st.disponible)} {mat.unidad}</span>}
        </Field>
        <Field label={t === 'Ajuste' ? 'Cantidad (+ suma / − resta)' : 'Cantidad'} req err={f.errs.cantidad}><Input type="number" inputMode="decimal" value={f.v.cantidad} onChange={f.set('cantidad')} invalid={f.errs.cantidad} /></Field>
        <Field label="Fecha" req><Input type="date" value={f.v.fecha} onChange={f.set('fecha')} /></Field>
        {t === 'Entrada' && <>
          <Field label="Proveedor"><Select placeholder="Sin indicar" value={f.v.proveedorId} onChange={f.set('proveedorId')} options={data.proveedores.map((p) => ({ value: p.id, label: p.nombre }))} /></Field>
          <Field label="Factura / remito"><Input value={f.v.comprobante} onChange={f.set('comprobante')} /></Field>
          <Field label="Nuevo valor unitario" hint="Opcional: actualiza el precio del material." err={f.errs.valorUnitario}><Input type="number" inputMode="decimal" value={f.v.valorUnitario} onChange={f.set('valorUnitario')} /></Field>
        </>}
        {(t === 'Salida' || t === 'Devolución') && <>
          <Field label="Servicio"><Select placeholder="Sin vincular" value={f.v.servicioId} onChange={(e) => { const s = data.servicios.find((x) => x.id === e.target.value); f.setV({ ...f.v, servicioId: e.target.value, proyectoId: s?.proyectoId || f.v.proyectoId }) }} options={servicios.map((s) => ({ value: s.id, label: `${s.codigo} · ${s.tipo}` }))} /></Field>
          {!tecnico && <Field label="Proyecto"><Select placeholder="Sin vincular" value={f.v.proyectoId} onChange={f.set('proyectoId')} options={data.proyectos.map((p) => ({ value: p.id, label: `${p.codigo} · ${p.nombre}` }))} /></Field>}
        </>}
        <Field label="Motivo" req={t === 'Ajuste'} err={f.errs.motivo} className="span2"><Input value={f.v.motivo} onChange={f.set('motivo')} placeholder={t === 'Ajuste' ? 'Ej.: Ajuste por conteo físico' : t === 'Devolución' ? 'Ej.: Devolución de material no utilizado' : ''} /></Field>
      </div>
    </Modal>
  )
}

// ---------------- Entradas / Salidas ----------------
export function Movimientos({ tipo }) {
  const { data, usuario } = useApp()
  const [nuevo, setNuevo] = useState(false)
  const [q, setQ] = useState('')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const tecnico = !veTodo(usuario)
  const tipos = tipo === 'Entrada' ? ['Entrada', 'Devolución'] : ['Salida']
  const movs = data.movimientos.filter((m) => tipos.includes(m.tipo) && (!tecnico || m.creadoPor === usuario.id) &&
    (!desde || m.fecha >= desde) && (!hasta || m.fecha <= hasta) && matches(q, nombre(data.materiales, m.materialId), m.motivo, m.comprobante))
    .sort((a, b) => String(b.fecha + b.creadoEn).localeCompare(a.fecha + a.creadoEn))
  const titulo = tipo === 'Entrada' ? 'Entradas' : 'Salidas'
  return (
    <>
      <PageHead crumbs={[...CRUMB, { label: titulo }]} title={titulo}
        desc={tipo === 'Entrada' ? 'Ingreso de mercadería al depósito (compras y devoluciones).' : tecnico ? 'Materiales que retiraste o consumiste en tus servicios.' : 'Egresos de materiales hacia servicios y proyectos.'}>
        <Btn variant="primary" icon={tipo === 'Entrada' ? PackagePlus : PackageMinus} onClick={() => setNuevo(true)}>Registrar {tipo.toLowerCase()}</Btn>
      </PageHead>
      <Card>
        <div className="toolbar">
          <Field label="Buscar" className="grow"><Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Material, motivo, comprobante…" /></Field>
          <Field label="Desde"><Input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></Field>
          <Field label="Hasta"><Input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} /></Field>
        </div>
        <TablaMovimientos movs={movs} exportTitle={titulo} />
      </Card>
      {nuevo && <MovimientoModal tipo={tipo} onClose={() => setNuevo(false)} />}
    </>
  )
}

// ---------------- Reservas ----------------
export function Reservas() {
  const { data, add, update } = useApp()
  const toast = useToast()
  const [nuevo, setNuevo] = useState(false)
  const [ver, setVer] = useState('Activa')
  const f = useForm({ materialId: '', cantidad: '', proyectoId: '', servicioId: '', fecha: hoy(), observaciones: '' })
  const rows = data.reservas.filter((r) => !ver || r.estado === ver).sort((a, b) => String(b.fecha).localeCompare(a.fecha))
  const guardar = () => {
    if (!f.validar({ materialId: 'Seleccione un material.', cantidad: 'Indique la cantidad.' })) return
    if (!(Number(f.v.cantidad) > 0)) return f.setErrs({ cantidad: 'La cantidad tiene que ser mayor que 0.' })
    if (!f.v.proyectoId && !f.v.servicioId) return f.setErrs({ proyectoId: 'Vincule la reserva a un proyecto o servicio.' })
    const mat = data.materiales.find((m) => m.id === f.v.materialId)
    const st = stockDe(mat, data.movimientos, data.reservas)
    if (Number(f.v.cantidad) > st.disponible) return f.setErrs({ cantidad: `Solo hay ${st.disponible} disponibles.` })
    add('reservas', { ...f.v, cantidad: Number(f.v.cantidad), estado: 'Activa' }, 'Reserva de material')
    toast('Reserva creada.')
    setNuevo(false)
    f.setV({ materialId: '', cantidad: '', proyectoId: '', servicioId: '', fecha: hoy(), observaciones: '' })
  }
  const consumir = (r) => {
    add('movimientos', { tipo: 'Salida', materialId: r.materialId, cantidad: r.cantidad, fecha: hoy(), proyectoId: r.proyectoId, servicioId: r.servicioId, motivo: 'Consumo de reserva' }, 'Salida de material')
    update('reservas', r.id, { estado: 'Consumida' }, 'Consumo de reserva')
    toast('Reserva consumida: se registró la salida.')
  }
  return (
    <>
      <PageHead crumbs={[...CRUMB, { label: 'Reservas' }]} title="Reservas" desc="Material apartado para un proyecto o servicio. No se descuenta del físico hasta que se consume, pero deja de estar disponible.">
        <Btn variant="primary" icon={Plus} onClick={() => setNuevo(true)}>Nueva reserva</Btn>
      </PageHead>
      <Card>
        <div className="toolbar"><Field label="Estado"><Select placeholder="Todas" value={ver} onChange={(e) => setVer(e.target.value)} options={['Activa', 'Consumida', 'Liberada']} /></Field></div>
        <DataTable rows={rows} exportTitle="Reservas" empty="No hay reservas." columns={[
          { key: 'material', label: 'Material', primary: true, value: (r) => nombre(data.materiales, r.materialId) },
          { key: 'cantidad', label: 'Cantidad', right: true },
          { key: 'destino', label: 'Para', value: (r) => [r.proyectoId && nombre(data.proyectos, r.proyectoId), r.servicioId && nombre(data.servicios, r.servicioId, 'codigo')].filter(Boolean).join(' · ') },
          { key: 'fecha', label: 'Fecha', render: (r) => fmtDate(r.fecha) },
          { key: 'estado', label: 'Estado', render: (r) => <Badge>{r.estado}</Badge>, value: (r) => r.estado },
          { key: 'acc', label: '', acts: true, noExport: true, sortable: false, render: (r) => r.estado === 'Activa' && <div className="row"><Btn size="sm" onClick={() => consumir(r)}>Consumir</Btn><Btn size="sm" variant="ghost" onClick={() => update('reservas', r.id, { estado: 'Liberada' }, 'Liberación de reserva')}>Liberar</Btn></div> },
        ]} />
      </Card>
      {nuevo && (
        <Modal title="Nueva reserva" onClose={() => setNuevo(false)} footer={<><Btn onClick={() => setNuevo(false)}>Cancelar</Btn><Btn variant="primary" onClick={guardar}>Reservar</Btn></>}>
          <div className="grid g2">
            <Field label="Material" req err={f.errs.materialId} className="span2"><Select placeholder="Seleccionar…" value={f.v.materialId} onChange={f.set('materialId')} options={conStock(data).filter((m) => m.activo !== false).map((m) => ({ value: m.id, label: `${m.codigo} · ${m.nombre} (disp. ${m.disponible})` }))} /></Field>
            <Field label="Cantidad" req err={f.errs.cantidad}><Input type="number" inputMode="decimal" value={f.v.cantidad} onChange={f.set('cantidad')} /></Field>
            <Field label="Fecha"><Input type="date" value={f.v.fecha} onChange={f.set('fecha')} /></Field>
            <Field label="Proyecto" err={f.errs.proyectoId}><Select placeholder="Sin vincular" value={f.v.proyectoId} onChange={f.set('proyectoId')} options={data.proyectos.filter((p) => !['Finalizado', 'Cancelado'].includes(p.estado)).map((p) => ({ value: p.id, label: `${p.codigo} · ${p.nombre}` }))} /></Field>
            <Field label="Servicio"><Select placeholder="Sin vincular" value={f.v.servicioId} onChange={f.set('servicioId')} options={data.servicios.filter((s) => !['Finalizado', 'Cancelado'].includes(s.estado)).map((s) => ({ value: s.id, label: `${s.codigo} · ${s.tipo}` }))} /></Field>
          </div>
        </Modal>
      )}
    </>
  )
}

// ---------------- Inventario físico ----------------
export function InventarioFisico() {
  const { data, add, empresa, usuario } = useApp()
  const toast = useToast()
  const [cat, setCat] = useState('')
  const [conteo, setConteo] = useState({})
  const mats = conStock(data).filter((m) => m.activo !== false && (!cat || m.categoria === cat)).sort((a, b) => a.codigo.localeCompare(b.codigo))
  const malos = mats.filter((m) => conteo[m.id] !== undefined && conteo[m.id] !== '' && !(Number(conteo[m.id]) >= 0))
  const difs = mats.filter((m) => conteo[m.id] !== undefined && conteo[m.id] !== '' && Number(conteo[m.id]) >= 0 && Number(conteo[m.id]) !== m.fisico)
  const aplicar = () => {
    if (malos.length) return toast(`Revisá el conteo de ${malos.map((m) => m.codigo).join(', ')}: no puede ser negativo.`, 'error')
    for (const m of difs) add('movimientos', { tipo: 'Ajuste', materialId: m.id, cantidad: Number(conteo[m.id]) - m.fisico, fecha: hoy(), motivo: 'Ajuste por conteo físico' }, 'Ajuste por conteo físico')
    toast(`${difs.length} ajuste(s) registrados.`)
    setConteo({})
  }
  const informe = async () => {
    const p = await nuevoPDF(empresa, 'Informe de inventario físico', `${fmtDate(hoy())} · ${cat || 'Todas las categorías'} · Responsable: ${usuario.nombre}`)
    p.tabla(['Código', 'Material', 'Ubicación', 'Unidad', 'Sistema', 'Contado', 'Diferencia'], mats.map((m) => {
      const c = conteo[m.id]
      return [m.codigo, m.nombre, m.ubicacion || '', m.unidad || '', fmtNum(m.fisico), c === undefined || c === '' ? '' : fmtNum(c), c === undefined || c === '' ? '' : fmtNum(Number(c) - m.fisico)]
    }))
    p.y += 14; p.salto(20); p.doc.line(14, p.y, 80, p.y); p.doc.setFontSize(8); p.doc.text('Firma del responsable', 14, p.y + 4)
    p.guardar('inventario-fisico-' + hoy())
  }
  return (
    <>
      <PageHead crumbs={[...CRUMB, { label: 'Inventario físico' }]} title="Inventario físico" desc="Cargá lo que contaste en el depósito. Las diferencias se registran como ajustes. Podés imprimir la planilla para contar en papel.">
        <Btn icon={FileText} onClick={informe}>Planilla / informe PDF</Btn>
        <Btn variant="primary" disabled={!difs.length} onClick={aplicar}>Aplicar {difs.length || ''} ajuste{difs.length === 1 ? '' : 's'}</Btn>
      </PageHead>
      <Card>
        <div className="toolbar"><Field label="Categoría"><Select placeholder="Todas" value={cat} onChange={(e) => setCat(e.target.value)} options={CATEGORIAS.map((c) => c.nombre)} /></Field></div>
        <DataTable rows={mats} empty="No hay materiales cargados." columns={[
          { key: 'codigo', label: 'Código' },
          { key: 'nombre', label: 'Material', primary: true },
          { key: 'ubicacion', label: 'Ubicación' },
          { key: 'fisico', label: 'Sistema', right: true, render: (m) => `${fmtNum(m.fisico)} ${m.unidad || ''}` },
          { key: 'contado', label: 'Contado', sortable: false, render: (m) => <Input type="number" inputMode="decimal" style={{ width: 110, height: 34 }} value={conteo[m.id] ?? ''} onChange={(e) => setConteo({ ...conteo, [m.id]: e.target.value })} /> },
          { key: 'dif', label: 'Diferencia', right: true, sortable: false, render: (m) => { const c = conteo[m.id]; if (c === undefined || c === '') return '—'; const d = Number(c) - m.fisico; return <b style={{ color: d ? (d > 0 ? 'var(--good)' : 'var(--critical)') : undefined }}>{d > 0 ? '+' : ''}{fmtNum(d)}</b> } },
        ]} />
      </Card>
    </>
  )
}
