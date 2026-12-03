import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Plus, Pencil, Play, CheckCircle2, XCircle, FileText, PackageMinus, MapPin, Phone, Trash2, Undo2, UserCheck } from 'lucide-react'
import { useApp, archivoADataURL } from '../lib/store'
import { conStock, puede, nombre, stockDe, veTodo } from '../lib/domain'
import { ESTADOS_PROYECTO, ESTADOS_SERVICIO, TIPOS_SERVICIO, ESTADOS_HERRAMIENTA, REGLAS } from '../lib/catalogs'
import { fmtDate, fmtDateTime, fmtMoney, fmtNum, hoy, matches, nextCode, ahoraISO } from '../lib/utils'
import { nuevoPDF } from '../lib/export'
import { Badge, Btn, Card, CardHead, Confirm, DataTable, Empty, Field, Input, Modal, PageHead, PhotoInput, Select, SignaturePad, StoredImg, Textarea, useForm, useToast } from '../components/ui'
import { MovimientoModal } from './Inventario'

const usuariosActivos = (data) => data.usuarios.filter((u) => u.activo)
const optsUsuarios = (data) => usuariosActivos(data).map((u) => ({ value: u.id, label: `${u.nombre} (${u.rol})` }))

// =============== PROYECTOS ===============
export function Proyectos() {
  const { data, usuario } = useApp()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [est, setEst] = useState('')
  const [cli, setCli] = useState('')
  const tecnico = !veTodo(usuario)
  const rows = data.proyectos.filter((p) => (!tecnico || p.responsableId === usuario.id || data.servicios.some((s) => s.proyectoId === p.id && s.tecnicoId === usuario.id)) &&
    (!est || p.estado === est) && (!cli || p.clienteId === cli) && matches(q, p.nombre, p.codigo, p.direccion))
  return (
    <>
      <PageHead crumbs={[{ label: 'Inicio', to: '/' }, { label: 'Proyectos' }]} title="Proyectos" desc="Obras y trabajos de mayor alcance para un cliente, con materiales, servicios y documentos.">
        {puede(usuario, 'proyectos') && <Btn variant="primary" icon={Plus} to="/proyectos/nuevo">Nuevo proyecto</Btn>}
      </PageHead>
      <Card>
        <div className="toolbar">
          <Field label="Buscar" className="grow"><Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre o código…" /></Field>
          <Field label="Estado"><Select placeholder="Todos" value={est} onChange={(e) => setEst(e.target.value)} options={ESTADOS_PROYECTO} /></Field>
          {!tecnico && <Field label="Cliente"><Select placeholder="Todos" value={cli} onChange={(e) => setCli(e.target.value)} options={data.clientes.map((c) => ({ value: c.id, label: c.nombre }))} /></Field>}
        </div>
        <DataTable rows={rows} exportTitle="Proyectos" onRow={(r) => nav(`/proyectos/${r.id}`)} initialSort={{ key: 'codigo', dir: 'desc' }}
          empty={data.proyectos.length ? 'No se encontraron proyectos con esos filtros.' : 'Todavía no hay proyectos. Hacé clic en «Nuevo proyecto».'}
          columns={[
            { key: 'codigo', label: 'Código' },
            { key: 'nombre', label: 'Proyecto', primary: true },
            { key: 'cliente', label: 'Cliente', value: (r) => nombre(data.clientes, r.clienteId) },
            { key: 'responsable', label: 'Responsable', value: (r) => nombre(data.usuarios, r.responsableId) },
            { key: 'fechaInicio', label: 'Inicio', render: (r) => fmtDate(r.fechaInicio), value: (r) => r.fechaInicio },
            { key: 'fechaPrevista', label: 'Fin previsto', render: (r) => fmtDate(r.fechaPrevista), value: (r) => r.fechaPrevista },
            { key: 'estado', label: 'Estado', render: (r) => <Badge>{r.estado}</Badge>, value: (r) => r.estado },
          ]} />
      </Card>
    </>
  )
}

export function ProyectoForm() {
  const { id } = useParams()
  const { data, add, update } = useApp()
  const nav = useNavigate()
  const toast = useToast()
  const actual = data.proyectos.find((p) => p.id === id)
  const f = useForm(actual || { nombre: '', clienteId: '', responsableId: '', direccion: '', fechaInicio: hoy(), fechaPrevista: '', estado: 'Planificación', presupuesto: '', descripcion: '', observaciones: '' })
  const guardar = () => {
    if (!f.validar({ nombre: 'El nombre es obligatorio.', clienteId: 'Seleccione un cliente.', fechaInicio: 'Indique la fecha de inicio.' })) return
    if (f.v.fechaPrevista && f.v.fechaPrevista < f.v.fechaInicio) return f.setErrs({ fechaPrevista: 'No puede ser anterior a la fecha de inicio.' })
    if (f.v.presupuesto !== '' && f.v.presupuesto != null && !(Number(f.v.presupuesto) >= 0)) return f.setErrs({ presupuesto: 'El presupuesto no puede ser negativo.' })
    if (actual) { update('proyectos', id, f.v, 'Edición de proyecto'); toast('Proyecto actualizado.'); nav(`/proyectos/${id}`) }
    else { const r = add('proyectos', { ...f.v, codigo: nextCode(data.proyectos, 'PRY-') }, 'Alta de proyecto'); toast(`Proyecto ${r.codigo} creado.`); nav(`/proyectos/${r.id}`) }
  }
  return (
    <>
      <PageHead crumbs={[{ label: 'Inicio', to: '/' }, { label: 'Proyectos', to: '/proyectos' }, { label: actual ? 'Editar' : 'Nuevo' }]} title={actual ? `Editar ${actual.codigo}` : 'Nuevo proyecto'} desc="El código se asigna automáticamente." />
      <Card pad>
        <div className="grid g2">
          <Field label="Nombre del proyecto" req err={f.errs.nombre} className="span2"><Input value={f.v.nombre} onChange={f.set('nombre')} invalid={f.errs.nombre} /></Field>
          <Field label="Cliente" req err={f.errs.clienteId}><Select placeholder="Seleccionar…" value={f.v.clienteId} onChange={(e) => { const c = data.clientes.find((x) => x.id === e.target.value); f.setV({ ...f.v, clienteId: e.target.value, direccion: f.v.direccion || c?.direccion || '' }) }} options={data.clientes.filter((c) => c.activo !== false).map((c) => ({ value: c.id, label: c.nombre }))} invalid={f.errs.clienteId} /></Field>
          <Field label="Responsable" hint="Persona a cargo de la ejecución."><Select placeholder="Sin asignar" value={f.v.responsableId} onChange={f.set('responsableId')} options={optsUsuarios(data)} /></Field>
          <Field label="Dirección" hint="Dónde se ejecuta el proyecto." className="span2"><Input value={f.v.direccion} onChange={f.set('direccion')} /></Field>
          <Field label="Fecha de inicio" req err={f.errs.fechaInicio}><Input type="date" value={f.v.fechaInicio} onChange={f.set('fechaInicio')} /></Field>
          <Field label="Fecha prevista de finalización" err={f.errs.fechaPrevista}><Input type="date" value={f.v.fechaPrevista} onChange={f.set('fechaPrevista')} /></Field>
          <Field label={actual ? 'Estado' : 'Estado inicial'}><Select value={f.v.estado} onChange={f.set('estado')} options={ESTADOS_PROYECTO} /></Field>
          <Field label="Presupuesto (opcional)" err={f.errs.presupuesto}><Input type="number" min="0" inputMode="decimal" value={f.v.presupuesto} onChange={f.set('presupuesto')} /></Field>
          <Field label="Descripción" hint="Alcance general del trabajo." className="span2"><Textarea value={f.v.descripcion} onChange={f.set('descripcion')} /></Field>
          <Field label="Observaciones" className="span2"><Textarea value={f.v.observaciones} onChange={f.set('observaciones')} /></Field>
        </div>
        <div className="row" style={{ marginTop: 18 }}><Btn variant="primary" onClick={guardar}>Guardar proyecto</Btn><Btn onClick={() => nav(-1)}>Cancelar</Btn></div>
      </Card>
    </>
  )
}

export function ProyectoDetalle() {
  const { id } = useParams()
  const { data, usuario, update, empresa } = useApp()
  const nav = useNavigate()
  const [tab, setTab] = useState('servicios')
  const [cambio, setCambio] = useState(null)
  const p = data.proyectos.find((x) => x.id === id)
  const mats = useMemo(() => {
    const m = {}
    for (const mv of data.movimientos.filter((x) => x.proyectoId === id && (x.tipo === 'Salida' || x.tipo === 'Devolución'))) {
      const mat = data.materiales.find((z) => z.id === mv.materialId)
      if (!mat) continue
      m[mat.id] ??= { id: mat.id, nombre: mat.nombre, unidad: mat.unidad, valor: Number(mat.valorUnitario || 0), cantidad: 0 }
      m[mat.id].cantidad += mv.tipo === 'Salida' ? Number(mv.cantidad) : -Number(mv.cantidad)
    }
    return Object.values(m)
  }, [data, id])
  if (!p) return <Empty>Proyecto no encontrado.</Empty>
  const servicios = data.servicios.filter((s) => s.proyectoId === id)
  const reservas = data.reservas.filter((r) => r.proyectoId === id && r.estado === 'Activa')
  const docs = data.documentos.filter((d) => d.proyectoId === id)
  const facturas = data.comprobantes.filter((c) => c.proyectoId === id && c.estado !== 'Anulada')
  const costo = mats.reduce((a, m) => a + m.cantidad * m.valor, 0)
  const facturado = facturas.reduce((a, c) => a + (c.tipo === 'Nota de Crédito' ? -1 : 1) * Number(c.importeTotal || 0), 0)
  const gest = puede(usuario, 'proyectos')
  return (
    <>
      <PageHead crumbs={[{ label: 'Inicio', to: '/' }, { label: 'Proyectos', to: '/proyectos' }, { label: p.codigo }]} title={p.nombre} desc={`${p.codigo} · ${nombre(data.clientes, p.clienteId)}`}>
        {gest && <><Select value={p.estado} onChange={(e) => setCambio(e.target.value)} options={ESTADOS_PROYECTO} style={{ width: 200 }} />
          <Btn icon={Plus} to={`/servicios/nuevo?proyecto=${id}`}>Servicio</Btn><Btn icon={Pencil} to={`/proyectos/${id}/editar`}>Editar</Btn></>}
      </PageHead>
      <div className="stack">
        <Card pad>
          <div className="dl">
            <div><span>Estado</span><b><Badge>{p.estado}</Badge></b></div>
            <div><span>Responsable</span><b>{nombre(data.usuarios, p.responsableId)}</b></div>
            <div><span>Inicio</span><b>{fmtDate(p.fechaInicio)}</b></div>
            <div><span>Fin previsto</span><b>{fmtDate(p.fechaPrevista)}</b></div>
            {p.fechaReal && <div><span>Finalizado</span><b>{fmtDate(p.fechaReal)}</b></div>}
            <div><span>Dirección</span><b>{p.direccion ? <a href={`https://maps.google.com/?q=${encodeURIComponent(p.direccion)}`} target="_blank" rel="noreferrer">{p.direccion}</a> : '—'}</b></div>
            {puede(usuario, 'datos.comerciales') && <>
              <div><span>Presupuesto</span><b>{p.presupuesto ? fmtMoney(p.presupuesto, empresa.moneda) : '—'}</b></div>
              <div><span>Costo de materiales</span><b>{fmtMoney(costo, empresa.moneda)}</b></div>
              <div><span>Facturado</span><b>{fmtMoney(facturado, empresa.moneda)}</b></div>
            </>}
            <div style={{ gridColumn: '1/-1' }}><span>Descripción</span><b style={{ whiteSpace: 'pre-wrap' }}>{p.descripcion || '—'}</b></div>
          </div>
        </Card>
        <div>
          <div className="tabs">
            {[['servicios', `Servicios (${servicios.length})`], ['materiales', `Materiales (${mats.length})`], ['reservas', `Reservas (${reservas.length})`], ['documentos', `Documentos (${docs.length})`]].map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}
          </div>
          <Card>
            {tab === 'servicios' && <DataTable rows={servicios} onRow={(r) => nav(`/servicios/${r.id}`)} empty="Sin servicios vinculados." columns={[
              { key: 'codigo', label: 'Código' }, { key: 'tipo', label: 'Tipo', primary: true },
              { key: 'tecnico', label: 'Técnico', value: (r) => nombre(data.usuarios, r.tecnicoId) },
              { key: 'fecha', label: 'Fecha', render: (r) => fmtDate(r.fecha) }, { key: 'estado', label: 'Estado', render: (r) => <Badge>{r.estado}</Badge> }]} />}
            {tab === 'materiales' && <DataTable rows={mats} empty="Todavía no se usaron materiales en este proyecto." columns={[
              { key: 'nombre', label: 'Material', primary: true }, { key: 'cantidad', label: 'Cantidad neta', right: true, render: (r) => `${fmtNum(r.cantidad)} ${r.unidad || ''}` },
              ...(!puede(usuario, 'datos.comerciales') ? [] : [{ key: 'costo', label: 'Costo', right: true, value: (r) => r.cantidad * r.valor, render: (r) => fmtMoney(r.cantidad * r.valor, empresa.moneda) }])]} />}
            {tab === 'reservas' && <DataTable rows={reservas} empty="Sin reservas activas." columns={[
              { key: 'm', label: 'Material', primary: true, value: (r) => nombre(data.materiales, r.materialId) }, { key: 'cantidad', label: 'Cantidad', right: true }, { key: 'fecha', label: 'Fecha', render: (r) => fmtDate(r.fecha) }]} />}
            {tab === 'documentos' && <DataTable rows={docs} onRow={(r) => nav(`/contratos/${r.id}`)} empty="Sin contratos ni actas vinculados." columns={[
              { key: 'titulo', label: 'Documento', primary: true }, { key: 'tipo', label: 'Tipo' }, { key: 'estado', label: 'Estado', render: (r) => <Badge>{r.estado}</Badge> }]} />}
          </Card>
        </div>
      </div>
      {cambio && cambio !== p.estado && <Confirm title="Cambiar estado" text={`¿Pasar el proyecto de «${p.estado}» a «${cambio}»?`} pedirMotivo={cambio === 'Cancelado' ? 'Motivo de la cancelación' : null}
        onCancel={() => setCambio(null)} onOk={(motivo) => { update('proyectos', id, { estado: cambio, fechaReal: cambio === 'Finalizado' ? hoy() : p.fechaReal, motivoCancelacion: motivo || p.motivoCancelacion }, 'Cambio de estado de proyecto', `${p.estado} → ${cambio}${motivo ? ' · ' + motivo : ''}`); setCambio(null) }} />}
    </>
  )
}

// =============== SERVICIOS ===============
export function Servicios() {
  const { data, usuario } = useApp()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [est, setEst] = useState('')
  const [tec, setTec] = useState('')
  const [desde, setDesde] = useState('')
  const tecnico = !veTodo(usuario)
  const rows = data.servicios.filter((s) => (!tecnico || s.tecnicoId === usuario.id) && (!est || s.estado === est) && (!tec || s.tecnicoId === tec) && (!desde || s.fecha >= desde) &&
    matches(q, s.codigo, s.tipo, s.direccion, nombre(data.clientes, s.clienteId)))
  return (
    <>
      <PageHead crumbs={[{ label: 'Inicio', to: '/' }, { label: 'Servicios' }]} title={tecnico ? 'Mis servicios' : 'Servicios'} desc="Trabajos técnicos puntuales: instalación, mantenimiento o reparación. El técnico registra fotos, materiales y la firma del cliente desde el celular.">
        {puede(usuario, 'servicios') && <Btn variant="primary" icon={Plus} to="/servicios/nuevo">Nuevo servicio</Btn>}
      </PageHead>
      <Card>
        <div className="toolbar">
          <Field label="Buscar" className="grow"><Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Código, tipo, cliente, dirección…" /></Field>
          <Field label="Estado"><Select placeholder="Todos" value={est} onChange={(e) => setEst(e.target.value)} options={ESTADOS_SERVICIO} /></Field>
          {!tecnico && <Field label="Técnico"><Select placeholder="Todos" value={tec} onChange={(e) => setTec(e.target.value)} options={optsUsuarios(data)} /></Field>}
          <Field label="Desde"><Input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></Field>
        </div>
        <DataTable rows={rows} exportTitle="Servicios" onRow={(r) => nav(`/servicios/${r.id}`)} initialSort={{ key: 'fecha', dir: 'desc' }}
          empty={data.servicios.length ? 'No hay servicios con esos filtros.' : 'Todavía no hay servicios cargados.'}
          columns={[
            { key: 'codigo', label: 'Código' },
            { key: 'tipo', label: 'Servicio', primary: true },
            { key: 'cliente', label: 'Cliente', value: (r) => nombre(data.clientes, r.clienteId) },
            { key: 'tecnico', label: 'Técnico', value: (r) => nombre(data.usuarios, r.tecnicoId) },
            { key: 'fecha', label: 'Fecha', render: (r) => `${fmtDate(r.fecha)} ${r.hora || ''}`, value: (r) => `${r.fecha} ${r.hora || ''}` },
            { key: 'estado', label: 'Estado', render: (r) => <Badge>{r.estado}</Badge>, value: (r) => r.estado },
          ]} />
      </Card>
    </>
  )
}

export function ServicioForm() {
  const { id } = useParams()
  const { data, add, update } = useApp()
  const nav = useNavigate()
  const toast = useToast()
  const qs = new URLSearchParams(location.hash.split('?')[1] || '')
  const actual = data.servicios.find((s) => s.id === id)
  const proyIni = data.proyectos.find((p) => p.id === qs.get('proyecto'))
  const f = useForm(actual || { clienteId: proyIni?.clienteId || '', proyectoId: proyIni?.id || '', tecnicoId: '', tipo: '', direccion: proyIni?.direccion || '', fecha: hoy(), hora: '09:00', estado: 'Pendiente', descripcion: '', observaciones: '' })
  const guardar = () => {
    if (!f.validar({ clienteId: 'Seleccione un cliente.', tipo: 'Seleccione el tipo de servicio.', fecha: 'Indique la fecha.' })) return
    const v = { ...f.v, estado: !actual && f.v.tecnicoId && f.v.estado === 'Pendiente' ? 'Programado' : f.v.estado }
    if (actual) { update('servicios', id, v, 'Edición de servicio'); toast('Servicio actualizado.'); nav(`/servicios/${id}`) }
    else { const r = add('servicios', { ...v, codigo: nextCode(data.servicios, 'SRV-'), fotos: [] }, 'Alta de servicio'); toast(`Servicio ${r.codigo} creado.`); nav(`/servicios/${r.id}`) }
  }
  return (
    <>
      <PageHead crumbs={[{ label: 'Inicio', to: '/' }, { label: 'Servicios', to: '/servicios' }, { label: actual ? 'Editar' : 'Nuevo' }]} title={actual ? `Editar ${actual.codigo}` : 'Nuevo servicio'} desc="Programá un servicio técnico. Si asignás un técnico, queda «Programado» y le aparece en su celular." />
      <Card pad>
        <div className="grid g2">
          <Field label="Cliente" req err={f.errs.clienteId}><Select placeholder="Seleccionar…" value={f.v.clienteId} invalid={f.errs.clienteId} onChange={(e) => { const c = data.clientes.find((x) => x.id === e.target.value); f.setV({ ...f.v, clienteId: e.target.value, direccion: f.v.direccion || c?.direccion || '' }) }} options={data.clientes.filter((c) => c.activo !== false).map((c) => ({ value: c.id, label: c.nombre }))} /></Field>
          <Field label="Proyecto" hint="Opcional. Asocia el servicio a un proyecto."><Select placeholder="Sin asignar" value={f.v.proyectoId} onChange={f.set('proyectoId')} options={data.proyectos.filter((p) => !f.v.clienteId || p.clienteId === f.v.clienteId).map((p) => ({ value: p.id, label: `${p.codigo} · ${p.nombre}` }))} /></Field>
          <Field label="Técnico asignado"><Select placeholder="Sin asignar" value={f.v.tecnicoId} onChange={f.set('tecnicoId')} options={optsUsuarios(data)} /></Field>
          <Field label="Tipo de servicio" req err={f.errs.tipo}><Select placeholder="Seleccionar…" value={f.v.tipo} onChange={f.set('tipo')} options={TIPOS_SERVICIO} invalid={f.errs.tipo} /></Field>
          <Field label="Dirección" className="span2"><Input value={f.v.direccion} onChange={f.set('direccion')} /></Field>
          <Field label="Fecha" req><Input type="date" value={f.v.fecha} onChange={f.set('fecha')} /></Field>
          <Field label="Hora"><Input type="time" value={f.v.hora} onChange={f.set('hora')} /></Field>
          <Field label={actual ? 'Estado' : 'Estado inicial'}><Select value={f.v.estado} onChange={f.set('estado')} options={ESTADOS_SERVICIO} /></Field>
          <Field label="Descripción" hint="Qué hay que hacer." className="span2"><Textarea value={f.v.descripcion} onChange={f.set('descripcion')} /></Field>
          <Field label="Observaciones" className="span2"><Textarea value={f.v.observaciones} onChange={f.set('observaciones')} /></Field>
        </div>
        <div className="row" style={{ marginTop: 18 }}><Btn variant="primary" onClick={guardar}>Guardar servicio</Btn><Btn onClick={() => nav(-1)}>Cancelar</Btn></div>
      </Card>
    </>
  )
}

export function ServicioDetalle() {
  const { id } = useParams()
  const { data, usuario, update, empresa } = useApp()
  const toast = useToast()
  const [mov, setMov] = useState(null)
  const [firmar, setFirmar] = useState(false)
  const [finalizar, setFinalizar] = useState(false)
  const [cancelar, setCancelar] = useState(false)
  const s = data.servicios.find((x) => x.id === id)
  const [trabajo, setTrabajo] = useState(s?.trabajoRealizado || '')
  if (!s) return <Empty>Servicio no encontrado.</Empty>
  const cliente = data.clientes.find((c) => c.id === s.clienteId)
  const esMio = s.tecnicoId === usuario.id
  const gest = puede(usuario, 'servicios')
  const puedeEjecutar = (esMio || gest) && !['Finalizado', 'Cancelado'].includes(s.estado)
  const movs = data.movimientos.filter((m) => m.servicioId === id && (m.tipo === 'Salida' || m.tipo === 'Devolución'))
  const bloqueoFin = !trabajo.trim() ? 'Falta describir el trabajo realizado. Completalo antes de finalizar.'
    : REGLAS.firmaObligatoria && !s.firma ? 'La firma del cliente es obligatoria para finalizar (regla configurada por el administrador).'
    : (s.fotos?.length || 0) < Number(REGLAS.fotosMinimas || 0) ? `Hay que cargar al menos ${REGLAS.fotosMinimas} foto(s) antes de finalizar.` : ''
  const guardarTrabajo = () => { if (trabajo !== (s.trabajoRealizado || '')) { update('servicios', id, { trabajoRealizado: trabajo }); toast('Guardado.') } }

  const pdf = async () => {
    const p = await nuevoPDF(empresa, `Constancia de servicio ${s.codigo}`, `${s.tipo} · ${fmtDate(s.fecha)}`)
    p.campos2([['Cliente', cliente?.nombre], ['CUIT', cliente?.cuit], ['Dirección', s.direccion], ['Técnico', nombre(data.usuarios, s.tecnicoId)], ['Inicio', fmtDateTime(s.inicio)], ['Fin', fmtDateTime(s.fin)], ['Estado', s.estado], ['Proyecto', s.proyectoId ? nombre(data.proyectos, s.proyectoId) : '—']])
    if (s.descripcion) p.campo('Trabajo solicitado', s.descripcion)
    p.campo('Trabajo realizado', s.trabajoRealizado)
    if (movs.length) { p.titulo('Materiales utilizados'); p.tabla(['Material', 'Tipo', 'Cantidad'], movs.map((m) => { const mat = data.materiales.find((x) => x.id === m.materialId); return [mat?.nombre || '', m.tipo, `${fmtNum(m.cantidad)} ${mat?.unidad || ''}`] })) }
    if (s.fotos?.length) {
      p.titulo('Registro fotográfico')
      let x = 14
      for (const ref of s.fotos.slice(0, 9)) {
        const du = await archivoADataURL(ref)
        if (x > 140) { x = 14; p.y += 48 }
        p.imagen(du, 56, 42, x)
        x += 61
      }
      p.y += 48
    }
    if (s.firma) {
      p.titulo('Conformidad del cliente')
      p.campos2([['Conformidad', s.firma.conformidad], ['Firmó', `${s.firma.nombre}${s.firma.dni ? ' · DNI ' + s.firma.dni : ''}`]])
      if (s.firma.observaciones) p.campo('Observaciones del cliente', s.firma.observaciones)
      p.imagen(s.firma.dataUrl, 70, 30)
      p.y += 33
      p.doc.setFontSize(8); p.doc.text(`Firmado el ${fmtDateTime(s.firma.fecha)}`, 14, p.y)
    }
    p.guardar(`constancia-${s.codigo}`)
  }

  return (
    <>
      <PageHead crumbs={[{ label: 'Inicio', to: '/' }, { label: 'Servicios', to: '/servicios' }, { label: s.codigo }]} title={`${s.codigo} · ${s.tipo}`} desc={`${cliente?.nombre || ''} · ${fmtDate(s.fecha)} ${s.hora || ''}`}>
        <Btn icon={FileText} onClick={pdf}>Constancia PDF</Btn>
        {gest && <Btn icon={Pencil} to={`/servicios/${id}/editar`}>Editar</Btn>}
        {gest && !['Finalizado', 'Cancelado'].includes(s.estado) && <Btn variant="danger" icon={XCircle} onClick={() => setCancelar(true)}>Cancelar</Btn>}
      </PageHead>

      <div className="stack">
        {puedeEjecutar && (
          <Card pad style={{ borderColor: 'var(--brand)' }}>
            <div className="row">
              <div className="grow"><b>Estado: </b><Badge>{s.estado}</Badge>{s.inicio && <span className="muted small"> · iniciado {fmtDateTime(s.inicio)}</span>}</div>
              {s.estado !== 'En ejecución'
                ? <Btn variant="primary" icon={Play} onClick={() => { update('servicios', id, { estado: 'En ejecución', inicio: s.inicio || ahoraISO() }, 'Inicio de servicio'); toast('Servicio iniciado.') }}>Iniciar servicio</Btn>
                : <Btn variant="primary" icon={CheckCircle2} onClick={() => { guardarTrabajo(); setFinalizar(true) }}>Finalizar servicio</Btn>}
            </div>
          </Card>
        )}

        <Card pad>
          <div className="dl">
            <div><span>Cliente</span><b>{cliente?.nombre || '—'}</b></div>
            <div><span>Contacto</span><b>{cliente?.contacto || '—'} {cliente?.telefono && <a href={`tel:${cliente.telefono}`}><Phone size={13} style={{ verticalAlign: -2 }} /> {cliente.telefono}</a>}</b></div>
            <div><span>Dirección</span><b>{s.direccion ? <a href={`https://maps.google.com/?q=${encodeURIComponent(s.direccion)}`} target="_blank" rel="noreferrer"><MapPin size={13} style={{ verticalAlign: -2 }} /> {s.direccion}</a> : '—'}</b></div>
            <div><span>Técnico</span><b>{nombre(data.usuarios, s.tecnicoId)}</b></div>
            <div><span>Proyecto</span><b>{s.proyectoId ? nombre(data.proyectos, s.proyectoId) : '—'}</b></div>
            {s.fin && <div><span>Finalizado</span><b>{fmtDateTime(s.fin)}</b></div>}
            <div style={{ gridColumn: '1/-1' }}><span>Descripción</span><b style={{ whiteSpace: 'pre-wrap' }}>{s.descripcion || '—'}</b></div>
            {s.observaciones && <div style={{ gridColumn: '1/-1' }}><span>Observaciones</span><b style={{ whiteSpace: 'pre-wrap' }}>{s.observaciones}</b></div>}
            {s.motivoCancelacion && <div style={{ gridColumn: '1/-1' }}><span>Motivo de cancelación</span><b>{s.motivoCancelacion}</b></div>}
          </div>
        </Card>

        <Card>
          <CardHead title="Trabajo realizado" sub="Describí lo que se hizo. Se guarda al salir del campo." />
          <div className="card-pad">
            {puedeEjecutar ? <Textarea value={trabajo} onChange={(e) => setTrabajo(e.target.value)} onBlur={guardarTrabajo} placeholder="Ej.: Se instaló el cargador, se verificó la puesta a tierra…" style={{ minHeight: 110 }} />
              : <div style={{ whiteSpace: 'pre-wrap' }}>{s.trabajoRealizado || <span className="muted">Sin descripción.</span>}</div>}
          </div>
        </Card>

        <Card>
          <CardHead title={`Fotos (${s.fotos?.length || 0})`} sub="Antes, durante y después. Se comprimen automáticamente." />
          <div className="card-pad"><PhotoInput value={s.fotos || []} disabled={!puedeEjecutar} carpeta={`servicios/${s.codigo}`} onChange={(fotos) => update('servicios', id, { fotos }, 'Actualización de fotos de servicio')} /></div>
        </Card>

        <Card>
          <CardHead title="Materiales utilizados">{puedeEjecutar && <><Btn size="sm" icon={PackageMinus} onClick={() => setMov('Salida')}>Registrar uso</Btn><Btn size="sm" icon={Undo2} onClick={() => setMov('Devolución')}>Devolución</Btn></>}</CardHead>
          <DataTable rows={movs} empty="No se registraron materiales en este servicio." columns={[
            { key: 'm', label: 'Material', primary: true, value: (r) => nombre(data.materiales, r.materialId) },
            { key: 'tipo', label: 'Tipo', render: (r) => <Badge tone={r.tipo === 'Salida' ? 'warning' : 'good'}>{r.tipo}</Badge> },
            { key: 'cantidad', label: 'Cantidad', right: true, render: (r) => `${fmtNum(r.cantidad)} ${data.materiales.find((x) => x.id === r.materialId)?.unidad || ''}` },
            { key: 'fecha', label: 'Fecha', render: (r) => fmtDate(r.fecha) }]} />
        </Card>

        <Card>
          <CardHead title="Firma del cliente">{puedeEjecutar && !s.firma && <Btn size="sm" variant="primary" onClick={() => setFirmar(true)}>Firmar</Btn>}{s.firma && puedeEjecutar && <Btn size="sm" variant="ghost" onClick={() => update('servicios', id, { firma: null }, 'Firma de servicio eliminada')}>Rehacer</Btn>}</CardHead>
          <div className="card-pad">
            {s.firma ? (
              <div className="row" style={{ alignItems: 'flex-start', gap: 20 }}>
                <img src={s.firma.dataUrl} alt="Firma" style={{ background: '#fff', borderRadius: 8, border: '1px solid var(--border)', width: 260 }} />
                <div className="dl" style={{ flex: 1 }}>
                  <div><span>Firmó</span><b>{s.firma.nombre}{s.firma.dni ? ` · DNI ${s.firma.dni}` : ''}</b></div>
                  <div><span>Conformidad</span><b><Badge tone={s.firma.conformidad === 'Conforme' ? 'good' : 'warning'}>{s.firma.conformidad}</Badge></b></div>
                  <div><span>Fecha</span><b>{fmtDateTime(s.firma.fecha)}</b></div>
                  {s.firma.observaciones && <div style={{ gridColumn: '1/-1' }}><span>Observaciones</span><b>{s.firma.observaciones}</b></div>}
                </div>
              </div>
            ) : <span className="muted">Todavía no firmó el cliente. Al terminar, pasale el celular para que firme con el dedo.</span>}
          </div>
        </Card>
      </div>

      {mov && <MovimientoModal tipo={mov} servicioId={id} proyectoId={s.proyectoId} onClose={() => setMov(null)} />}
      {firmar && <FirmaModal cliente={cliente} onClose={() => setFirmar(false)} onOk={(firma) => { update('servicios', id, { firma }, 'Firma de conformidad del cliente'); setFirmar(false); toast('Firma registrada.') }} />}
      {finalizar && <Confirm title="Finalizar servicio" okLabel="Finalizar"
        text={bloqueoFin || (!s.firma ? 'El cliente todavía no firmó la conformidad. ¿Finalizar igual?' : '¿Confirmás que el servicio está terminado?')}
        onCancel={() => setFinalizar(false)}
        onOk={() => { if (bloqueoFin) return setFinalizar(false); update('servicios', id, { estado: 'Finalizado', fin: ahoraISO(), trabajoRealizado: trabajo }, 'Finalización de servicio'); setFinalizar(false); toast('Servicio finalizado.') }} />}
      {cancelar && <Confirm danger title="Cancelar servicio" okLabel="Cancelar servicio" text="El servicio quedará cancelado." pedirMotivo="Motivo de la cancelación" onCancel={() => setCancelar(false)}
        onOk={(motivo) => { update('servicios', id, { estado: 'Cancelado', motivoCancelacion: motivo }, 'Cancelación de servicio', motivo); setCancelar(false) }} />}
    </>
  )
}

export function FirmaModal({ cliente, titulo = 'Conformidad del cliente', onClose, onOk, conConformidad = true, extra }) {
  const [firma, setFirma] = useState(null)
  const [nom, setNom] = useState(cliente?.contacto || '')
  const [dni, setDni] = useState('')
  const [conf, setConf] = useState('Conforme')
  const [obs, setObs] = useState('')
  return (
    <Modal title={titulo} onClose={onClose} footer={<><Btn onClick={onClose}>Cancelar</Btn><Btn variant="primary" disabled={!firma || !nom.trim()} onClick={() => onOk({ dataUrl: firma, nombre: nom.trim(), dni, conformidad: conConformidad ? conf : undefined, observaciones: obs, fecha: ahoraISO() })}>Guardar firma</Btn></>}>
      <div className="stack">
        {conConformidad && <Field label="El trabajo fue…"><Select value={conf} onChange={(e) => setConf(e.target.value)} options={['Conforme', 'Conforme con observaciones', 'No conforme']} /></Field>}
        {conConformidad && conf !== 'Conforme' && <Field label="Observaciones del cliente"><Textarea value={obs} onChange={(e) => setObs(e.target.value)} /></Field>}
        <div className="grid g2">
          <Field label="Nombre de quien firma" req><Input value={nom} onChange={(e) => setNom(e.target.value)} /></Field>
          <Field label="DNI"><Input inputMode="numeric" value={dni} onChange={(e) => setDni(e.target.value)} /></Field>
        </div>
        {extra}
        <SignaturePad onChange={setFirma} />
      </div>
    </Modal>
  )
}

// =============== SOLICITUDES DE MATERIALES ===============
export function SolicitarMateriales() {
  const { data, usuario, add } = useApp()
  const nav = useNavigate()
  const toast = useToast()
  const [items, setItems] = useState([{ materialId: '', cantidad: '' }])
  const [servicioId, setServicioId] = useState('')
  const [proyectoId, setProyectoId] = useState('')
  const [obs, setObs] = useState('')
  const [err, setErr] = useState('')
  const tecnico = !veTodo(usuario)
  const mats = conStock(data).filter((m) => m.activo !== false)
  const misSol = data.solicitudes.filter((s) => s.solicitanteId === usuario.id).sort((a, b) => String(b.creadoEn).localeCompare(a.creadoEn))
  const enviar = () => {
    const ok = items.filter((i) => i.materialId && Number(i.cantidad) > 0)
    if (!ok.length) return setErr('Agregá al menos un material con cantidad.')
    if (!servicioId && !proyectoId) return setErr('Indicá para qué servicio o proyecto son los materiales.')
    const s = data.servicios.find((x) => x.id === servicioId)
    const valor = ok.reduce((a, i) => a + Number(i.cantidad) * Number(data.materiales.find((m) => m.id === i.materialId)?.valorUnitario || 0), 0)
    const auto = Number(REGLAS.autoAprobarHasta) > 0 && valor <= Number(REGLAS.autoAprobarHasta)
    add('solicitudes', { codigo: nextCode(data.solicitudes, 'SOL-'), solicitanteId: usuario.id, servicioId, proyectoId: proyectoId || s?.proyectoId || '', fecha: hoy(), items: ok.map((i) => ({ ...i, cantidad: Number(i.cantidad) })), observaciones: obs, valorEstimado: valor, estado: auto ? 'Aprobada' : 'Pendiente', aprobadoPor: auto ? 'auto' : undefined }, auto ? 'Solicitud de materiales (aprobada automáticamente)' : 'Solicitud de materiales')
    toast(auto ? 'Solicitud aprobada automáticamente. Retirá los materiales en el depósito.' : 'Solicitud enviada. Te avisamos cuando la aprueben.')
    setItems([{ materialId: '', cantidad: '' }]); setObs(''); setErr('')
  }
  return (
    <>
      <PageHead crumbs={[{ label: 'Inicio', to: '/' }, { label: 'Solicitar materiales' }]} title="Solicitar materiales" desc="Pedí los materiales que necesitás para un servicio o proyecto. Un gestor o el responsable de inventario la aprueba y te los entrega." />
      <div className="stack">
        <Card pad>
          <div className="grid g2">
            <Field label="Servicio"><Select placeholder="Sin vincular" value={servicioId} onChange={(e) => setServicioId(e.target.value)} options={data.servicios.filter((s) => !['Finalizado', 'Cancelado'].includes(s.estado) && (!tecnico || s.tecnicoId === usuario.id)).map((s) => ({ value: s.id, label: `${s.codigo} · ${s.tipo}` }))} /></Field>
            <Field label="Proyecto"><Select placeholder="Sin vincular" value={proyectoId} onChange={(e) => setProyectoId(e.target.value)} options={data.proyectos.filter((p) => !['Finalizado', 'Cancelado'].includes(p.estado)).map((p) => ({ value: p.id, label: `${p.codigo} · ${p.nombre}` }))} /></Field>
          </div>
          <hr className="sep" />
          <div className="stack" style={{ gap: 10 }}>
            {items.map((it, i) => {
              const m = mats.find((x) => x.id === it.materialId)
              return (
                <div className="row" key={i} style={{ flexWrap: 'nowrap', alignItems: 'flex-end' }}>
                  <Field label={i === 0 ? 'Material' : ''} className="grow"><Select placeholder="Seleccionar…" value={it.materialId} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, materialId: e.target.value } : x)))} options={mats.map((m) => ({ value: m.id, label: `${m.nombre} (disp. ${fmtNum(m.disponible)})` }))} /></Field>
                  <Field label={i === 0 ? 'Cantidad' : ''}><Input type="number" inputMode="decimal" style={{ width: 100 }} value={it.cantidad} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, cantidad: e.target.value } : x)))} placeholder={m?.unidad || ''} /></Field>
                  <button className="icon-btn" disabled={items.length === 1} onClick={() => setItems(items.filter((_, j) => j !== i))} aria-label="Quitar"><Trash2 /></button>
                </div>
              )
            })}
            <div><Btn size="sm" icon={Plus} onClick={() => setItems([...items, { materialId: '', cantidad: '' }])}>Agregar material</Btn></div>
            <Field label="Observaciones"><Textarea value={obs} onChange={(e) => setObs(e.target.value)} /></Field>
            {err && <div className="badge t-critical" style={{ whiteSpace: 'normal' }}>{err}</div>}
            <div><Btn variant="primary" onClick={enviar}>Enviar solicitud</Btn></div>
          </div>
        </Card>
        <Card>
          <CardHead title="Mis solicitudes" />
          <TablaSolicitudes rows={misSol} onRow={() => nav('/solicitudes')} />
        </Card>
      </div>
    </>
  )
}

function TablaSolicitudes({ rows, acciones, onRow }) {
  const { data } = useApp()
  return <DataTable rows={rows} onRow={onRow} exportTitle={acciones ? 'Solicitudes de materiales' : undefined} empty="No hay solicitudes." columns={[
    { key: 'codigo', label: 'Código' },
    { key: 'items', label: 'Materiales', primary: true, value: (r) => (r.items || []).map((i) => `${nombre(data.materiales, i.materialId)} × ${i.cantidad}`).join(', ') },
    { key: 'solicitante', label: 'Solicitante', value: (r) => nombre(data.usuarios, r.solicitanteId) },
    { key: 'para', label: 'Para', value: (r) => [r.servicioId && nombre(data.servicios, r.servicioId, 'codigo'), r.proyectoId && nombre(data.proyectos, r.proyectoId, 'codigo')].filter(Boolean).join(' · ') },
    { key: 'fecha', label: 'Fecha', render: (r) => fmtDate(r.fecha), value: (r) => r.fecha },
    { key: 'estado', label: 'Estado', render: (r) => <span><Badge>{r.estado}</Badge>{r.motivoRechazo && <div className="small muted">{r.motivoRechazo}</div>}</span>, value: (r) => r.estado },
    ...(acciones ? [{ key: 'acc', label: '', acts: true, noExport: true, sortable: false, render: acciones }] : []),
  ]} />
}

export function Solicitudes() {
  const { data, usuario, add, update } = useApp()
  const toast = useToast()
  const [est, setEst] = useState('Pendiente')
  const [rechazar, setRechazar] = useState(null)
  const aprueba = puede(usuario, 'solicitudes.aprobar')
  const rows = data.solicitudes.filter((s) => (aprueba || s.solicitanteId === usuario.id) && (!est || s.estado === est)).sort((a, b) => String(b.creadoEn).localeCompare(a.creadoEn))
  const entregar = (s) => {
    for (const it of s.items) {
      const m = data.materiales.find((x) => x.id === it.materialId)
      if (m && stockDe(m, data.movimientos, data.reservas).fisico < it.cantidad) return toast(`No hay stock suficiente de ${m.nombre}.`, 'error')
    }
    for (const it of s.items) add('movimientos', { tipo: 'Salida', materialId: it.materialId, cantidad: it.cantidad, fecha: hoy(), servicioId: s.servicioId, proyectoId: s.proyectoId, motivo: `Entrega de solicitud ${s.codigo}`, entregadoA: s.solicitanteId })
    update('solicitudes', s.id, { estado: 'Entregada', entregadoPor: usuario.id, fechaEntrega: hoy() }, 'Entrega de solicitud de materiales')
    toast('Materiales entregados: se registraron las salidas.')
  }
  return (
    <>
      <PageHead crumbs={[{ label: 'Inicio', to: '/' }, { label: 'Solicitudes' }]} title="Solicitudes de materiales" desc={aprueba ? 'Aprobá, rechazá y entregá los pedidos de los técnicos. Al entregar se descuenta el stock.' : 'Estado de tus pedidos de materiales.'}>
        <Btn icon={Plus} to="/solicitar-materiales">Nueva solicitud</Btn>
      </PageHead>
      <Card>
        <div className="toolbar"><Field label="Estado"><Select placeholder="Todas" value={est} onChange={(e) => setEst(e.target.value)} options={['Pendiente', 'Aprobada', 'Entregada', 'Rechazada']} /></Field></div>
        <TablaSolicitudes rows={rows} acciones={aprueba ? (s) => (
          <div className="row">
            {s.estado === 'Pendiente' && <><Btn size="sm" onClick={() => update('solicitudes', s.id, { estado: 'Aprobada', aprobadoPor: usuario.id }, 'Aprobación de solicitud')}>Aprobar</Btn><Btn size="sm" variant="ghost" onClick={() => setRechazar(s)}>Rechazar</Btn></>}
            {(s.estado === 'Aprobada' || (s.estado === 'Pendiente' && !REGLAS.entregaRequiereAprobacion)) && <Btn size="sm" variant="primary" onClick={() => entregar(s)}>Entregar</Btn>}
          </div>) : null} />
      </Card>
      {rechazar && <Confirm danger title="Rechazar solicitud" okLabel="Rechazar" text={`Solicitud ${rechazar.codigo}`} pedirMotivo="Motivo del rechazo" onCancel={() => setRechazar(null)}
        onOk={(motivo) => { update('solicitudes', rechazar.id, { estado: 'Rechazada', motivoRechazo: motivo }, 'Rechazo de solicitud', motivo); setRechazar(null) }} />}
    </>
  )
}

// =============== PATRIMONIO (HERRAMIENTAS) ===============
export function Patrimonio() {
  const { data, usuario, add, update, empresa } = useApp()
  const toast = useToast()
  const [tab, setTab] = useState('herramientas')
  const [q, setQ] = useState('')
  const [est, setEst] = useState('')
  const [form, setForm] = useState(null)
  const [prestar, setPrestar] = useState(null)
  const [devolver, setDevolver] = useState(null)
  const gest = puede(usuario, 'patrimonio')
  const tecnico = !veTodo(usuario)
  const herrs = data.herramientas.filter((h) => (!tecnico || h.responsableId === usuario.id) && (!est || h.estado === est) && matches(q, h.nombre, h.codigoPatrimonial, h.marca, h.numeroSerie))
  const prest = data.prestamos.filter((p) => !tecnico || p.responsableId === usuario.id).sort((a, b) => String(b.fechaEntrega).localeCompare(a.fechaEntrega))
  const h0 = hoy()
  return (
    <>
      <PageHead crumbs={[{ label: 'Inicio', to: '/' }, { label: 'Patrimonio' }]} title={tecnico ? 'Mis herramientas' : 'Patrimonio (herramientas)'} desc="Herramientas y equipos de la empresa: alta, préstamo a técnicos y devolución.">
        {gest && <Btn variant="primary" icon={Plus} onClick={() => setForm({})}>Nueva herramienta</Btn>}
      </PageHead>
      <div className="tabs"><button className={tab === 'herramientas' ? 'on' : ''} onClick={() => setTab('herramientas')}>Herramientas ({herrs.length})</button><button className={tab === 'prestamos' ? 'on' : ''} onClick={() => setTab('prestamos')}>Préstamos ({prest.filter((p) => !p.fechaDevolucionReal).length} abiertos)</button></div>
      <Card>
        {tab === 'herramientas' ? <>
          <div className="toolbar">
            <Field label="Buscar" className="grow"><Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre, código, marca, serie…" /></Field>
            <Field label="Estado"><Select placeholder="Todos" value={est} onChange={(e) => setEst(e.target.value)} options={ESTADOS_HERRAMIENTA} /></Field>
          </div>
          <DataTable rows={herrs} exportTitle="Herramientas" empty="No hay herramientas registradas." onRow={gest ? (r) => setForm(r) : undefined} columns={[
            { key: 'codigoPatrimonial', label: 'Código' },
            { key: 'nombre', label: 'Herramienta', primary: true },
            { key: 'marca', label: 'Marca / modelo', value: (r) => [r.marca, r.modelo].filter(Boolean).join(' ') },
            { key: 'responsable', label: 'En poder de', value: (r) => r.responsableId ? nombre(data.usuarios, r.responsableId) : r.ubicacion || 'Depósito' },
            { key: 'valor', label: 'Valor', right: true, value: (r) => Number(r.valor || 0), render: (r) => fmtMoney(r.valor, empresa.moneda) },
            { key: 'estado', label: 'Estado', render: (r) => <Badge>{r.estado}</Badge>, value: (r) => r.estado },
            ...(gest ? [{ key: 'acc', label: '', acts: true, noExport: true, sortable: false, render: (r) => (
              <span onClick={(e) => e.stopPropagation()}>
                {r.estado === 'Disponible' && <Btn size="sm" icon={UserCheck} onClick={() => setPrestar(r)}>Prestar</Btn>}
                {r.estado === 'En uso' && <Btn size="sm" icon={Undo2} onClick={() => setDevolver(data.prestamos.find((p) => p.herramientaId === r.id && !p.fechaDevolucionReal))}>Devolución</Btn>}
              </span>) }] : []),
          ]} />
        </> : (
          <DataTable rows={prest} exportTitle="Préstamos de herramientas" empty="No hay préstamos." columns={[
            { key: 'h', label: 'Herramienta', primary: true, value: (r) => nombre(data.herramientas, r.herramientaId) },
            { key: 'r', label: 'Responsable', value: (r) => nombre(data.usuarios, r.responsableId) },
            { key: 'fechaEntrega', label: 'Entrega', render: (r) => fmtDate(r.fechaEntrega) },
            { key: 'fechaDevolucionPrevista', label: 'Devolver el', render: (r) => <span style={{ color: !r.fechaDevolucionReal && r.fechaDevolucionPrevista < h0 ? 'var(--critical)' : undefined }}>{fmtDate(r.fechaDevolucionPrevista)}</span> },
            { key: 'estadoDevolucion', label: 'Estado', render: (r) => <Badge tone={r.fechaDevolucionReal ? (r.estadoDevolucion === 'Devuelta en condiciones' ? 'good' : 'warning') : r.fechaDevolucionPrevista < h0 ? 'critical' : 'info'}>{r.fechaDevolucionReal ? r.estadoDevolucion : r.fechaDevolucionPrevista < h0 ? 'Vencido' : 'En curso'}</Badge> },
            ...(gest ? [{ key: 'acc', label: '', acts: true, noExport: true, sortable: false, render: (r) => !r.fechaDevolucionReal && <Btn size="sm" onClick={() => setDevolver(r)}>Registrar devolución</Btn> }] : []),
          ]} />
        )}
      </Card>
      {form && <HerramientaModal h={form.id ? form : null} onClose={() => setForm(null)} />}
      {prestar && <PrestamoModal h={prestar} onClose={() => setPrestar(null)} />}
      {devolver && <DevolucionModal p={devolver} onClose={() => setDevolver(null)} />}
    </>
  )
}

function HerramientaModal({ h, onClose }) {
  const { data, add, update, empresa } = useApp()
  const toast = useToast()
  const f = useForm(h || { nombre: '', categoria: '', marca: '', modelo: '', numeroSerie: '', fechaAdquisicion: hoy(), valor: '', ubicacion: 'Depósito central', estado: 'Disponible', observaciones: '' })
  const guardar = () => {
    if (!f.validar({ nombre: 'El nombre es obligatorio.' })) return
    if (f.v.valor !== '' && f.v.valor != null && !(Number(f.v.valor) >= 0)) return f.setErrs({ valor: 'El valor no puede ser negativo.' })
    if (h) update('herramientas', h.id, { ...f.v, valor: Number(f.v.valor) || 0 }, 'Edición de herramienta')
    else add('herramientas', { ...f.v, codigoPatrimonial: nextCode(data.herramientas, 'PAT-', 'codigoPatrimonial'), valor: Number(f.v.valor) || 0 }, 'Alta de herramienta')
    toast(h ? 'Herramienta actualizada.' : 'Herramienta creada.')
    onClose()
  }
  return (
    <Modal title={h ? `Editar ${h.codigoPatrimonial}` : 'Nueva herramienta'} onClose={onClose} footer={<><Btn onClick={onClose}>Cancelar</Btn><Btn variant="primary" onClick={guardar}>Guardar</Btn></>}>
      <div className="grid g2">
        <Field label="Nombre" req err={f.errs.nombre} className="span2"><Input value={f.v.nombre} onChange={f.set('nombre')} /></Field>
        <Field label="Categoría"><Input value={f.v.categoria} onChange={f.set('categoria')} placeholder="Ej.: Medición, Eléctrica, Altura…" /></Field>
        <Field label="Marca"><Input value={f.v.marca} onChange={f.set('marca')} /></Field>
        <Field label="Modelo"><Input value={f.v.modelo} onChange={f.set('modelo')} /></Field>
        <Field label="Número de serie"><Input value={f.v.numeroSerie} onChange={f.set('numeroSerie')} /></Field>
        <Field label="Fecha de adquisición"><Input type="date" value={f.v.fechaAdquisicion} onChange={f.set('fechaAdquisicion')} /></Field>
        <Field label={`Valor (${empresa.moneda})`} err={f.errs.valor}><Input type="number" min="0" inputMode="decimal" value={f.v.valor} onChange={f.set('valor')} /></Field>
        <Field label="Ubicación"><Input value={f.v.ubicacion} onChange={f.set('ubicacion')} /></Field>
        {h && <Field label="Estado"><Select value={f.v.estado} onChange={f.set('estado')} options={ESTADOS_HERRAMIENTA} /></Field>}
        <Field label="Observaciones" className="span2"><Textarea value={f.v.observaciones} onChange={f.set('observaciones')} /></Field>
      </div>
    </Modal>
  )
}
function PrestamoModal({ h, onClose }) {
  const { data, add, update, empresa } = useApp()
  const toast = useToast()
  const f = useForm({ responsableId: '', fechaEntrega: hoy(), fechaDevolucionPrevista: '' })
  const guardar = () => {
    if (!f.validar({ responsableId: 'Seleccione un técnico o empleado.', fechaDevolucionPrevista: 'Indique cuándo debe devolverse.' })) return
    if (f.v.fechaEntrega && f.v.fechaDevolucionPrevista < f.v.fechaEntrega) return f.setErrs({ fechaDevolucionPrevista: 'No puede ser anterior a la entrega.' })
    add('prestamos', { herramientaId: h.id, ...f.v, estadoDevolucion: 'Pendiente' }, 'Préstamo de herramienta')
    update('herramientas', h.id, { estado: 'En uso', responsableId: f.v.responsableId })
    toast('Herramienta asignada correctamente.')
    onClose()
  }
  return (
    <Modal title={`Prestar ${h.nombre}`} onClose={onClose} footer={<><Btn onClick={onClose}>Cancelar</Btn><Btn variant="primary" onClick={guardar}>Asignar</Btn></>}>
      <div className="grid g2">
        <Field label="Técnico / empleado" req err={f.errs.responsableId} className="span2"><Select placeholder="Seleccionar…" value={f.v.responsableId} onChange={f.set('responsableId')} options={optsUsuarios(data)} /></Field>
        <Field label="Fecha de entrega"><Input type="date" value={f.v.fechaEntrega} onChange={f.set('fechaEntrega')} /></Field>
        <Field label="Devolución prevista" req err={f.errs.fechaDevolucionPrevista}><Input type="date" value={f.v.fechaDevolucionPrevista} onChange={f.set('fechaDevolucionPrevista')} /></Field>
      </div>
    </Modal>
  )
}
function DevolucionModal({ p, onClose }) {
  const { data, add, update, empresa } = useApp()
  const toast = useToast()
  const [estado, setEstado] = useState('Devuelta en condiciones')
  const [obs, setObs] = useState('')
  const guardar = () => {
    update('prestamos', p.id, { fechaDevolucionReal: hoy(), estadoDevolucion: estado, observaciones: obs }, 'Devolución de herramienta')
    update('herramientas', p.herramientaId, { estado: estado === 'Devuelta con problemas' ? 'En mantenimiento' : 'Disponible', responsableId: null })
    toast('Devolución registrada.')
    onClose()
  }
  return (
    <Modal title="Registrar devolución" onClose={onClose} footer={<><Btn onClick={onClose}>Cancelar</Btn><Btn variant="primary" onClick={guardar}>Guardar</Btn></>}>
      <div className="stack">
        <div><b>{nombre(data.herramientas, p.herramientaId)}</b> · {nombre(data.usuarios, p.responsableId)}</div>
        <Field label="Estado de la herramienta"><Select value={estado} onChange={(e) => setEstado(e.target.value)} options={['Devuelta en condiciones', 'Devuelta con problemas']} /></Field>
        <Field label="Observaciones"><Textarea value={obs} onChange={(e) => setObs(e.target.value)} /></Field>
      </div>
    </Modal>
  )
}
