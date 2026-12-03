import { Suspense, lazy, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Wrench, ShoppingCart, LayoutDashboard, Pencil } from 'lucide-react'
import { useApp } from '../lib/store'
import { conStock, calcularAlertas, nombre, veTodo, puede } from '../lib/domain'
import { CATEGORIAS, ESTADOS_PROYECTO, ESTADOS_SERVICIO } from '../lib/catalogs'
import { fmtMoney, fmtDate, hoy } from '../lib/utils'
import { Badge, Bars, Btn, Card, CardHead, DataTable, Donut, Field, Input, Kpi, PageHead, Select } from '../components/ui'

const FichajeRapido = lazy(() => import('./Fichaje').then((m) => ({ default: m.FichajeRapido })))
const DashboardVista = lazy(() => import('./bi/Dashboards').then((m) => ({ default: m.DashboardVista })))

function asignado(data, usuario) {
  const p = data.config.find((c) => c.id === 'paneles')
  if (!p) return null
  const id = p.usuarios?.[usuario.id] || p.roles?.[usuario.rol] || p.todos
  const d = id && data.dashboards.find((x) => x.id === id && Array.isArray(x.widgets))
  return d || null
}

export default function Panel() {
  const { data, usuario } = useApp()
  const [estandar, setEstandar] = useState(false)
  const d = asignado(data, usuario)
  if (d && !estandar) return (
    <div className="stack">
      <PageHead title={d.nombre} desc={d.descripcion || 'Panel principal'}>
        <Btn icon={LayoutDashboard} onClick={() => setEstandar(true)}>Panel estándar</Btn>
        {(d.usuarioId === usuario.id || usuario.rol === 'Administrador' || (d.editores || []).includes(usuario.id)) && <Btn icon={Pencil} to={`/dashboards/${d.id}`}>Abrir / editar</Btn>}
      </PageHead>
      <Suspense fallback={null}><FichajeRapido /></Suspense>
      <Suspense fallback={<div className="muted">Cargando panel…</div>}><DashboardVista id={d.id} embebido /></Suspense>
    </div>
  )
  return <PanelEstandar volver={d ? () => setEstandar(false) : null} />
}

function PanelEstandar({ volver }) {
  const { data, usuario, empresa } = useApp()
  const nav = useNavigate()
  const [f, setF] = useState({ desde: '', hasta: '', cliente: '', proyecto: '' })
  const tecnico = !veTodo(usuario)

  const enRango = (fecha) => (!f.desde || (fecha || '') >= f.desde) && (!f.hasta || (fecha || '') <= f.hasta)
  const proyectos = data.proyectos.filter((p) => enRango(p.fechaInicio) && (!f.cliente || p.clienteId === f.cliente) && (!f.proyecto || p.id === f.proyecto) && (!tecnico || p.responsableId === usuario.id))
  const servicios = data.servicios.filter((s) => enRango(s.fecha) && (!f.cliente || s.clienteId === f.cliente) && (!f.proyecto || s.proyectoId === f.proyecto) && (!tecnico || s.tecnicoId === usuario.id))
  const mats = useMemo(() => conStock(data), [data])
  const alertas = useMemo(() => calcularAlertas(data, usuario), [data, usuario])

  const k = {
    proyActivos: proyectos.filter((p) => !['Finalizado', 'Cancelado'].includes(p.estado)).length,
    servPend: servicios.filter((s) => ['Pendiente', 'Programado', 'Aguardando materiales', 'En ejecución'].includes(s.estado)).length,
    servOk: servicios.filter((s) => s.estado === 'Finalizado').length,
    criticos: mats.filter((m) => ['Agotado', 'Crítico', 'Atención'].includes(m.nivel)).length,
    reservados: new Set(data.reservas.filter((r) => r.estado === 'Activa').map((r) => r.materialId)).size,
    valor: mats.reduce((a, m) => a + Math.max(0, m.valor), 0),
    herrUso: data.herramientas.filter((h) => h.estado === 'En uso').length,
    solPend: data.solicitudes.filter((s) => s.estado === 'Pendiente').length,
  }

  const hoyStr = hoy()
  const misServicios = data.servicios
    .filter((s) => s.tecnicoId === usuario.id && !['Finalizado', 'Cancelado'].includes(s.estado))
    .sort((a, b) => `${a.fecha}${a.hora}`.localeCompare(`${b.fecha}${b.hora}`))

  return (
    <div className="stack">
      <PageHead title={`Hola, ${usuario.nombre.split(' ')[0]}`} desc={`Vista general de proyectos, servicios e inventario de ${empresa.razonSocial}.`}>
        {volver && <Btn icon={LayoutDashboard} onClick={volver}>Volver a mi panel</Btn>}
        {tecnico ? <Btn variant="primary" icon={ShoppingCart} to="/solicitar-materiales">Solicitar materiales</Btn> : <>
          <Btn icon={Plus} to="/proyectos/nuevo">Proyecto</Btn>
          <Btn variant="primary" icon={Plus} to="/servicios/nuevo">Servicio</Btn>
        </>}
      </PageHead>

      <Suspense fallback={null}><FichajeRapido /></Suspense>

      {misServicios.length > 0 && (
        <Card>
          <CardHead title="Mis servicios" sub="Asignados a vos, ordenados por fecha." />
          <DataTable rows={misServicios} onRow={(r) => nav(`/servicios/${r.id}`)} columns={[
            { key: 'codigo', label: 'Servicio', primary: true, render: (r) => <span><Wrench size={14} style={{ verticalAlign: -2 }} /> {r.codigo} · {r.tipo}</span> },
            { key: 'cliente', label: 'Cliente', value: (r) => nombre(data.clientes, r.clienteId) },
            { key: 'fecha', label: 'Fecha', render: (r) => <span>{r.fecha === hoyStr ? <b>Hoy</b> : fmtDate(r.fecha)} {r.hora || ''}</span> },
            { key: 'direccion', label: 'Dirección' },
            { key: 'estado', label: 'Estado', render: (r) => <Badge>{r.estado}</Badge> },
          ]} />
        </Card>
      )}

      {!tecnico && (
        <Card>
          <div className="toolbar">
            <Field label="Desde"><Input type="date" value={f.desde} onChange={(e) => setF({ ...f, desde: e.target.value })} /></Field>
            <Field label="Hasta"><Input type="date" value={f.hasta} onChange={(e) => setF({ ...f, hasta: e.target.value })} /></Field>
            <Field label="Cliente" className="grow"><Select placeholder="Todos" value={f.cliente} onChange={(e) => setF({ ...f, cliente: e.target.value })} options={data.clientes.map((c) => ({ value: c.id, label: c.nombre }))} /></Field>
            <Field label="Proyecto" className="grow"><Select placeholder="Todos" value={f.proyecto} onChange={(e) => setF({ ...f, proyecto: e.target.value })} options={data.proyectos.map((p) => ({ value: p.id, label: `${p.codigo} · ${p.nombre}` }))} /></Field>
            {(f.desde || f.hasta || f.cliente || f.proyecto) && <Btn onClick={() => setF({ desde: '', hasta: '', cliente: '', proyecto: '' })}>Limpiar</Btn>}
          </div>
        </Card>
      )}

      <div className="grid g4">
        <Kpi label="Proyectos activos" value={k.proyActivos} to="/proyectos" />
        <Kpi label="Servicios pendientes" value={k.servPend} tone="warning" to="/servicios" />
        <Kpi label="Servicios completados" value={k.servOk} tone="good" to="/servicios" />
        <Kpi label="Materiales críticos" value={k.criticos} sub="Agotado, crítico o en atención" tone="critical" to="/inventario/criticos" />
        {!tecnico && <>
          <Kpi label="Materiales reservados" value={k.reservados} sub="Con al menos una reserva activa" tone="neutral" to="/inventario/reservas" />
          <Kpi label="Valor del inventario" value={fmtMoney(k.valor, empresa.moneda)} />
          <Kpi label="Herramientas en uso" value={k.herrUso} tone="neutral" to="/patrimonio" />
          <Kpi label="Solicitudes pendientes" value={k.solPend} tone="warning" to="/solicitudes" />
        </>}
      </div>

      <div className="grid g2">
        <Card><CardHead title="Proyectos por estado" /><div className="card-pad"><Donut data={ESTADOS_PROYECTO.map((e) => ({ label: e, value: proyectos.filter((p) => p.estado === e).length }))} /></div></Card>
        <Card><CardHead title="Servicios por estado" /><div className="card-pad"><Donut data={ESTADOS_SERVICIO.map((e) => ({ label: e, value: servicios.filter((s) => s.estado === e).length }))} /></div></Card>
        {!tecnico && <>
          <Card><CardHead title="Valor de inventario por línea de servicio" sub="Existencia física × valor unitario, por categoría." />
            <div className="card-pad"><Bars format={(v) => fmtMoney(v, empresa.moneda)} data={CATEGORIAS.map((c) => ({ label: c.nombre, color: c.color, value: mats.filter((m) => m.categoria === c.nombre).reduce((a, m) => a + Math.max(0, m.valor), 0) }))} /></div></Card>
          <Card><CardHead title="Materiales críticos por línea de servicio" sub="Agotados, críticos o en atención, por categoría." />
            <div className="card-pad"><Bars data={CATEGORIAS.map((c) => ({ label: c.nombre, color: c.color, value: mats.filter((m) => m.categoria === c.nombre && m.nivel !== 'Normal').length }))} /></div></Card>
        </>}
      </div>

      {alertas.length > 0 && (
        <Card>
          <CardHead title={`Alertas activas (${alertas.length})`}><Btn size="sm" to="/alertas">Ver todas</Btn></CardHead>
          <div className="timeline" style={{ padding: '0 18px' }}>
            {alertas.slice(0, 5).map((a) => (
              <div className="ev" key={a.id} style={{ cursor: 'pointer' }} onClick={() => nav(a.ruta)}>
                <Badge tone={a.nivel}>{a.tipo}</Badge><span>{a.texto}</span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  )
}
