import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Trash2, ArrowUp, ArrowDown, CheckCheck, Pencil } from 'lucide-react'
import { useApp } from '../lib/store'
import { calcularAlertas, calcularNotificaciones, conStock, nombre } from '../lib/domain'
import { CATEGORIAS, ESTADOS_PROYECTO, ESTADOS_SERVICIO, TIPOS_SERVICIO } from '../lib/catalogs'
import { fmtDate, fmtDateTime, fmtMoney, fmtNum, matches, hoy } from '../lib/utils'
import { Badge, Bars, Btn, Card, CardHead, DataTable, Donut, Empty, Field, Input, Kpi, Modal, PageHead, Select, useToast } from '../components/ui'

const C0 = [{ label: 'Inicio', to: '/' }]

export function Alertas() {
  const { data, usuario } = useApp()
  const nav = useNavigate()
  const [tipo, setTipo] = useState('')
  const alertas = useMemo(() => calcularAlertas(data, usuario), [data, usuario])
  const tipos = [...new Set(alertas.map((a) => a.tipo))]
  const rows = alertas.filter((a) => !tipo || a.tipo === tipo)
  return (
    <>
      <PageHead crumbs={[...C0, { label: 'Alertas' }]} title="Alertas" desc="Situaciones que requieren atención: stock bajo mínimo, préstamos vencidos, solicitudes y firmas pendientes. Se calculan solas y desaparecen cuando se resuelven." />
      <Card>
        {tipos.length > 1 && <div className="toolbar"><Field label="Tipo"><Select placeholder="Todas" value={tipo} onChange={(e) => setTipo(e.target.value)} options={tipos} /></Field></div>}
        <DataTable rows={rows} onRow={(r) => nav(r.ruta)} empty="No hay alertas activas. ¡Todo en orden!" columns={[
          { key: 'tipo', label: 'Tipo', render: (r) => <Badge tone={r.nivel}>{r.tipo}</Badge>, value: (r) => r.tipo },
          { key: 'texto', label: 'Detalle', primary: true },
        ]} />
      </Card>
    </>
  )
}

export function Notificaciones() {
  const { data, usuario, add } = useApp()
  const nav = useNavigate()
  const notifs = useMemo(() => calcularNotificaciones(data, usuario), [data, usuario])
  const alertas = useMemo(() => calcularAlertas(data, usuario), [data, usuario])
  const marcar = (n) => !n.leida && add('notificaciones_leidas', { usuarioId: usuario.id, notifId: n.id })
  return (
    <>
      <PageHead crumbs={[...C0, { label: 'Notificaciones' }]} title="Notificaciones" desc="Lo que te asignaron: servicios, proyectos, herramientas y respuestas a tus solicitudes.">
        {notifs.some((n) => !n.leida) && <Btn icon={CheckCheck} onClick={() => notifs.filter((n) => !n.leida).forEach(marcar)}>Marcar todas como leídas</Btn>}
      </PageHead>
      <div className="stack">
        <Card>
          {notifs.length === 0 ? <Empty>No tenés notificaciones.</Empty> : (
            <div className="timeline" style={{ padding: '0 18px' }}>
              {notifs.map((n) => (
                <div className="ev" key={n.id} style={{ cursor: 'pointer', opacity: n.leida ? 0.6 : 1 }} onClick={() => { marcar(n); nav(n.ruta) }}>
                  {!n.leida ? <Badge tone="info">No leída</Badge> : <Badge tone="neutral">Leída</Badge>}
                  <span className="grow">{n.texto}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
        {alertas.length > 0 && <Card><CardHead title={`Alertas (${alertas.length})`}><Btn size="sm" to="/alertas">Ver alertas</Btn></CardHead></Card>}
      </div>
    </>
  )
}

export function Auditoria() {
  const { data } = useApp()
  const [q, setQ] = useState('')
  const [u, setU] = useState('')
  const [desde, setDesde] = useState('')
  const rows = data.auditoria.filter((a) => (!u || a.usuarioId === u) && (!desde || a.fecha >= desde) && matches(q, a.accion, a.entidad, a.detalle, a.usuarioNombre))
  return (
    <>
      <PageHead crumbs={[...C0, { label: 'Auditoría' }]} title="Auditoría del sistema" desc="Registro de quién hizo qué y cuándo. No se puede editar ni borrar." />
      <Card>
        <div className="toolbar">
          <Field label="Buscar" className="grow"><Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Acción, registro, detalle…" /></Field>
          <Field label="Usuario"><Select placeholder="Todos" value={u} onChange={(e) => setU(e.target.value)} options={data.usuarios.map((x) => ({ value: x.id, label: x.nombre }))} /></Field>
          <Field label="Desde"><Input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></Field>
        </div>
        <DataTable rows={rows} exportTitle="Auditoría" initialSort={{ key: 'fecha', dir: 'desc' }} empty="Sin registros." columns={[
          { key: 'fecha', label: 'Fecha', render: (r) => fmtDateTime(r.fecha), value: (r) => r.fecha, exportar: (r) => fmtDateTime(r.fecha) },
          { key: 'usuarioNombre', label: 'Usuario' },
          { key: 'accion', label: 'Acción', primary: true },
          { key: 'entidad', label: 'Registro' },
          { key: 'detalle', label: 'Detalle' },
        ]} />
      </Card>
    </>
  )
}

// ---------- Informes ----------
function useInformes() {
  const { data, empresa } = useApp()
  const m = (v) => fmtMoney(v, empresa.moneda)
  return {
    'Inventario valorizado': {
      desc: 'Stock actual de cada material con su valor.',
      rows: () => conStock(data).filter((x) => x.activo !== false),
      cols: [{ key: 'codigo', label: 'Código' }, { key: 'nombre', label: 'Material', primary: true }, { key: 'categoria', label: 'Categoría' }, { key: 'fisico', label: 'Físico', right: true, value: (r) => r.fisico }, { key: 'disponible', label: 'Disponible', right: true, value: (r) => r.disponible }, { key: 'valorUnitario', label: 'Valor unit.', right: true, value: (r) => Number(r.valorUnitario || 0), render: (r) => m(r.valorUnitario) }, { key: 'valor', label: 'Valor total', right: true, value: (r) => r.valor, render: (r) => m(r.valor) }],
      fecha: false,
    },
    'Movimientos de inventario': {
      desc: 'Entradas, salidas, devoluciones y ajustes del período.',
      rows: (d, h) => data.movimientos.filter((x) => (!d || x.fecha >= d) && (!h || x.fecha <= h)),
      cols: [{ key: 'fecha', label: 'Fecha', render: (r) => fmtDate(r.fecha), value: (r) => r.fecha }, { key: 'tipo', label: 'Tipo' }, { key: 'mat', label: 'Material', primary: true, value: (r) => nombre(data.materiales, r.materialId) }, { key: 'cantidad', label: 'Cantidad', right: true, value: (r) => Number(r.cantidad) }, { key: 'srv', label: 'Servicio', value: (r) => r.servicioId ? nombre(data.servicios, r.servicioId, 'codigo') : '' }, { key: 'motivo', label: 'Motivo' }],
      fecha: true,
    },
    'Servicios por técnico': {
      desc: 'Cantidad de servicios y finalizados por cada técnico en el período.',
      rows: (d, h) => data.usuarios.map((u) => { const s = data.servicios.filter((x) => x.tecnicoId === u.id && (!d || x.fecha >= d) && (!h || x.fecha <= h)); return { id: u.id, nombre: u.nombre, total: s.length, fin: s.filter((x) => x.estado === 'Finalizado').length, pend: s.filter((x) => !['Finalizado', 'Cancelado'].includes(x.estado)).length } }).filter((r) => r.total),
      cols: [{ key: 'nombre', label: 'Técnico', primary: true }, { key: 'total', label: 'Asignados', right: true }, { key: 'fin', label: 'Finalizados', right: true }, { key: 'pend', label: 'Pendientes', right: true }],
      fecha: true,
    },
    'Servicios detallados': {
      desc: 'Todos los servicios del período con cliente, técnico y estado.',
      rows: (d, h) => data.servicios.filter((x) => (!d || x.fecha >= d) && (!h || x.fecha <= h)),
      cols: [{ key: 'codigo', label: 'Código' }, { key: 'fecha', label: 'Fecha', render: (r) => fmtDate(r.fecha), value: (r) => r.fecha }, { key: 'tipo', label: 'Tipo', primary: true }, { key: 'cli', label: 'Cliente', value: (r) => nombre(data.clientes, r.clienteId) }, { key: 'tec', label: 'Técnico', value: (r) => nombre(data.usuarios, r.tecnicoId) }, { key: 'estado', label: 'Estado' }],
      fecha: true,
    },
    'Facturación por cliente': {
      desc: 'Total facturado (neto de notas de crédito) por cliente en el período.',
      rows: (d, h) => data.clientes.map((c) => { const f = data.comprobantes.filter((x) => x.clienteId === c.id && x.estado !== 'Anulada' && x.estado !== 'Borrador' && (!d || x.fechaEmision >= d) && (!h || x.fechaEmision <= h)); const s = (x) => (x.tipo === 'Nota de Crédito' ? -1 : 1); return { id: c.id, nombre: c.nombre, cant: f.length, total: f.reduce((a, x) => a + s(x) * Number(x.importeTotal || 0), 0), cobrado: f.filter((x) => x.estado === 'Cobrada').reduce((a, x) => a + s(x) * Number(x.importeTotal || 0), 0) } }).filter((r) => r.cant),
      cols: [{ key: 'nombre', label: 'Cliente', primary: true }, { key: 'cant', label: 'Comprobantes', right: true }, { key: 'total', label: 'Total', right: true, render: (r) => m(r.total) }, { key: 'cobrado', label: 'Cobrado', right: true, render: (r) => m(r.cobrado) }, { key: 'pend', label: 'Pendiente', right: true, value: (r) => r.total - r.cobrado, render: (r) => m(r.total - r.cobrado) }],
      fecha: true,
    },
    'Costo de materiales por proyecto': {
      desc: 'Materiales consumidos (salidas menos devoluciones) valorizados por proyecto.',
      rows: () => data.proyectos.map((p) => { let c = 0; for (const mv of data.movimientos.filter((x) => x.proyectoId === p.id)) { const mat = data.materiales.find((z) => z.id === mv.materialId); const v = Number(mat?.valorUnitario || 0) * Number(mv.cantidad); if (mv.tipo === 'Salida') c += v; if (mv.tipo === 'Devolución') c -= v } return { id: p.id, codigo: p.codigo, nombre: p.nombre, estado: p.estado, costo: c, presupuesto: Number(p.presupuesto || 0) } }),
      cols: [{ key: 'codigo', label: 'Código' }, { key: 'nombre', label: 'Proyecto', primary: true }, { key: 'estado', label: 'Estado' }, { key: 'presupuesto', label: 'Presupuesto', right: true, render: (r) => m(r.presupuesto) }, { key: 'costo', label: 'Costo materiales', right: true, render: (r) => m(r.costo) }],
      fecha: false,
    },
    'Herramientas y préstamos': {
      desc: 'Estado de cada herramienta y quién la tiene.',
      rows: () => data.herramientas,
      cols: [{ key: 'codigoPatrimonial', label: 'Código' }, { key: 'nombre', label: 'Herramienta', primary: true }, { key: 'estado', label: 'Estado' }, { key: 'resp', label: 'En poder de', value: (r) => r.responsableId ? nombre(data.usuarios, r.responsableId) : 'Depósito' }, { key: 'valor', label: 'Valor', right: true, value: (r) => Number(r.valor || 0), render: (r) => m(r.valor) }],
      fecha: false,
    },
  }
}

export function Informes() {
  const informes = useInformes()
  const [sel, setSel] = useState('Inventario valorizado')
  const [d, setD] = useState('')
  const [h, setH] = useState('')
  const inf = informes[sel]
  const rows = inf.rows(d, h)
  return (
    <>
      <PageHead crumbs={[...C0, { label: 'Informes' }]} title="Informes" desc="Elegí un informe, filtrá el período y descargalo en PDF, Excel o CSV." />
      <Card>
        <div className="toolbar">
          <Field label="Informe" className="grow"><Select value={sel} onChange={(e) => setSel(e.target.value)} options={Object.keys(informes)} /></Field>
          {inf.fecha && <><Field label="Desde"><Input type="date" value={d} onChange={(e) => setD(e.target.value)} /></Field><Field label="Hasta"><Input type="date" value={h} onChange={(e) => setH(e.target.value)} /></Field></>}
        </div>
        <div className="muted small" style={{ padding: '0 16px 10px' }}>{inf.desc}</div>
        <DataTable key={sel} rows={rows} columns={inf.cols} exportTitle={`${sel}${d || h ? ` ${fmtDate(d)} a ${fmtDate(h || hoy())}` : ''}`} empty="Sin datos para este informe." />
      </Card>
    </>
  )
}

// ---------- Dashboards personalizados ----------
function useWidgets() {
  const { data, empresa } = useApp()
  return useMemo(() => {
    const mats = conStock(data)
    const h = hoy()
    const m = (v) => fmtMoney(v, empresa.moneda)
    return {
      'proy-activos': { grupo: 'Proyectos y servicios', label: 'Proyectos activos', tipo: 'numero', valor: () => data.proyectos.filter((p) => !['Finalizado', 'Cancelado'].includes(p.estado)).length },
      'proy-fin': { grupo: 'Proyectos y servicios', label: 'Proyectos finalizados', tipo: 'numero', valor: () => data.proyectos.filter((p) => p.estado === 'Finalizado').length },
      'proy-estado': { grupo: 'Proyectos y servicios', label: 'Proyectos por estado', tipo: 'dona', valor: () => ESTADOS_PROYECTO.map((e) => ({ label: e, value: data.proyectos.filter((p) => p.estado === e).length })) },
      'serv-estado': { grupo: 'Proyectos y servicios', label: 'Servicios por estado', tipo: 'dona', valor: () => ESTADOS_SERVICIO.map((e) => ({ label: e, value: data.servicios.filter((s) => s.estado === e).length })) },
      'serv-tipo': { grupo: 'Proyectos y servicios', label: 'Servicios por tipo', tipo: 'barras', valor: () => TIPOS_SERVICIO.map((t) => ({ label: t, value: data.servicios.filter((s) => s.tipo === t).length })).filter((x) => x.value) },
      'serv-tec': { grupo: 'Proyectos y servicios', label: 'Servicios finalizados por técnico', tipo: 'barras', valor: () => data.usuarios.map((u) => ({ label: u.nombre, value: data.servicios.filter((s) => s.tecnicoId === u.id && s.estado === 'Finalizado').length })).filter((x) => x.value) },
      'inv-valor': { grupo: 'Inventario', label: 'Valor total del inventario', tipo: 'numero', valor: () => m(mats.reduce((a, x) => a + Math.max(0, x.valor), 0)) },
      'inv-valor-cat': { grupo: 'Inventario', label: 'Valor de inventario por línea de servicio', tipo: 'barras', fmt: m, valor: () => CATEGORIAS.map((c) => ({ label: c.nombre, color: c.color, value: mats.filter((x) => x.categoria === c.nombre).reduce((a, x) => a + Math.max(0, x.valor), 0) })) },
      'inv-crit': { grupo: 'Inventario', label: 'Materiales críticos', tipo: 'numero', valor: () => mats.filter((x) => x.nivel !== 'Normal').length },
      'inv-crit-cat': { grupo: 'Inventario', label: 'Materiales críticos por línea de servicio', tipo: 'barras', valor: () => CATEGORIAS.map((c) => ({ label: c.nombre, color: c.color, value: mats.filter((x) => x.categoria === c.nombre && x.nivel !== 'Normal').length })) },
      'pat-uso': { grupo: 'Patrimonio', label: 'Herramientas en uso', tipo: 'numero', valor: () => data.herramientas.filter((x) => x.estado === 'En uso').length },
      'pat-venc': { grupo: 'Patrimonio', label: 'Préstamos de herramientas vencidos', tipo: 'numero', valor: () => data.prestamos.filter((p) => !p.fechaDevolucionReal && p.fechaDevolucionPrevista < h).length },
      'com-clientes': { grupo: 'Comercial', label: 'Clientes activos', tipo: 'numero', valor: () => data.clientes.filter((c) => c.activo !== false).length },
      'com-fact-mes': { grupo: 'Comercial', label: 'Facturado este mes', tipo: 'numero', valor: () => m(data.comprobantes.filter((c) => c.estado !== 'Anulada' && c.estado !== 'Borrador' && String(c.fechaEmision).slice(0, 7) === h.slice(0, 7)).reduce((a, c) => a + (c.tipo === 'Nota de Crédito' ? -1 : 1) * Number(c.importeTotal || 0), 0)) },
      'com-fact-cli': { grupo: 'Comercial', label: 'Facturación por cliente (top 8)', tipo: 'barras', fmt: m, valor: () => data.clientes.map((c) => ({ label: c.nombre, value: data.comprobantes.filter((f) => f.clienteId === c.id && f.estado !== 'Anulada' && f.estado !== 'Borrador').reduce((a, f) => a + (f.tipo === 'Nota de Crédito' ? -1 : 1) * Number(f.importeTotal || 0), 0) })).filter((x) => x.value).sort((a, b) => b.value - a.value).slice(0, 8) },
      'sis-usuarios': { grupo: 'Sistema', label: 'Usuarios activos', tipo: 'numero', valor: () => data.usuarios.filter((u) => u.activo).length },
      'sis-alertas': { grupo: 'Sistema', label: 'Alertas activas (stock + préstamos)', tipo: 'numero', valor: () => mats.filter((x) => x.nivel === 'Agotado' || x.nivel === 'Crítico').length + data.prestamos.filter((p) => !p.fechaDevolucionReal && p.fechaDevolucionPrevista < h).length },
    }
  }, [data, empresa])
}

export function Dashboards() {
  const { data, usuario, add, update, remove } = useApp()
  const toast = useToast()
  const W = useWidgets()
  const mios = data.dashboards.filter((d) => d.usuarioId === usuario.id || d.compartido)
  const [selId, setSelId] = useState(mios[0]?.id || '')
  const [nuevo, setNuevo] = useState(false)
  const [agregar, setAgregar] = useState(false)
  const [nom, setNom] = useState('')
  const sel = mios.find((d) => d.id === selId) || mios[0]
  const propio = sel && sel.usuarioId === usuario.id
  const crear = () => {
    if (!nom.trim()) return
    const r = add('dashboards', { nombre: nom.trim(), usuarioId: usuario.id, widgets: [], compartido: false })
    setSelId(r.id); setNom(''); setNuevo(false); setAgregar(true)
    toast('Dashboard creado. Agregá los datos que quieras mostrar.')
  }
  const mover = (i, d) => { const w = [...sel.widgets]; const j = i + d; if (j < 0 || j >= w.length) return; [w[i], w[j]] = [w[j], w[i]]; update('dashboards', sel.id, { widgets: w }) }
  return (
    <>
      <PageHead crumbs={[...C0, { label: 'Dashboards' }]} title="Dashboards" desc="Armá tus propios tableros eligiendo qué números y gráficos ver. Podés compartirlos con el equipo.">
        <Btn variant="primary" icon={Plus} onClick={() => setNuevo(true)}>Nuevo dashboard</Btn>
      </PageHead>
      {!mios.length ? <Card><Empty>Todavía no tenés dashboards. Creá uno y elegí qué datos mostrar.</Empty></Card> : (
        <div className="stack">
          <div className="row">
            <Select value={sel.id} onChange={(e) => setSelId(e.target.value)} options={mios.map((d) => ({ value: d.id, label: d.nombre + (d.compartido && d.usuarioId !== usuario.id ? ' (compartido)' : '') }))} style={{ maxWidth: 320 }} />
            {propio && <>
              <Btn icon={Plus} onClick={() => setAgregar(true)}>Agregar datos</Btn>
              <Btn icon={Pencil} onClick={() => { const n = prompt('Nuevo nombre', sel.nombre); if (n?.trim()) update('dashboards', sel.id, { nombre: n.trim() }) }}>Renombrar</Btn>
              <label className="check small"><input type="checkbox" checked={!!sel.compartido} onChange={(e) => update('dashboards', sel.id, { compartido: e.target.checked })} />Compartir con el equipo</label>
              <Btn variant="danger" icon={Trash2} onClick={() => { if (confirm('¿Eliminar este dashboard?')) { remove('dashboards', sel.id); setSelId(''); toast('Dashboard eliminado.') } }}>Eliminar</Btn>
            </>}
          </div>
          {!sel.widgets.length ? <Card><Empty>Este dashboard todavía no tiene datos cargados.</Empty></Card> : (
            <div className="grid g2">
              {sel.widgets.map((wid, i) => {
                const w = W[wid]
                if (!w) return null
                const tools = propio && <span className="row no-print" style={{ gap: 2 }}><Btn size="sm" variant="ghost" icon={ArrowUp} onClick={() => mover(i, -1)} /><Btn size="sm" variant="ghost" icon={ArrowDown} onClick={() => mover(i, 1)} /><Btn size="sm" variant="ghost" icon={Trash2} onClick={() => update('dashboards', sel.id, { widgets: sel.widgets.filter((_, j) => j !== i) })} /></span>
                if (w.tipo === 'numero') return <Card key={wid + i} className="kpi"><div className="row"><div className="lbl grow">{w.label}</div>{tools}</div><div className="val mono">{w.valor()}</div></Card>
                return <Card key={wid + i}><CardHead title={w.label}>{tools}</CardHead><div className="card-pad">{w.tipo === 'dona' ? <Donut data={w.valor()} /> : <Bars data={w.valor()} format={w.fmt} />}</div></Card>
              })}
            </div>
          )}
        </div>
      )}
      {nuevo && <Modal title="Nuevo dashboard" onClose={() => setNuevo(false)} footer={<><Btn onClick={() => setNuevo(false)}>Cancelar</Btn><Btn variant="primary" disabled={!nom.trim()} onClick={crear}>Crear</Btn></>}>
        <Field label="Nombre del dashboard"><Input value={nom} onChange={(e) => setNom(e.target.value)} autoFocus placeholder="Ej.: Resumen semanal" onKeyDown={(e) => e.key === 'Enter' && crear()} /></Field>
      </Modal>}
      {agregar && sel && <Modal title="Agregar datos" onClose={() => setAgregar(false)} footer={<Btn variant="primary" onClick={() => setAgregar(false)}>Listo</Btn>}>
        {[...new Set(Object.values(W).map((w) => w.grupo))].map((g) => (
          <div key={g} style={{ marginBottom: 14 }}>
            <div className="nav-title" style={{ padding: '4px 0' }}>{g}</div>
            {Object.entries(W).filter(([, w]) => w.grupo === g).map(([k, w]) => (
              <label key={k} className="check" style={{ padding: '6px 0' }}>
                <input type="checkbox" checked={sel.widgets.includes(k)} onChange={(e) => update('dashboards', sel.id, { widgets: e.target.checked ? [...sel.widgets, k] : sel.widgets.filter((x) => x !== k) })} />
                {w.label} <span className="muted small">· {w.tipo === 'numero' ? 'Número' : 'Gráfico'}</span>
              </label>
            ))}
          </div>
        ))}
      </Modal>}
    </>
  )
}
