import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Plus, Pencil, FileText, Send, CheckCircle2, XCircle, Copy, FileSignature, Trash2, Package, Wrench, MessageCircle, Mail, FolderPlus } from 'lucide-react'
import { useApp } from '../lib/store'
import { nombre, puede } from '../lib/domain'
import { ALICUOTAS, CONDICIONES_VENTA, ESTADOS_COTIZACION, TIPOS_SERVICIO } from '../lib/catalogs'
import { fmtDate, fmtMoney, fmtNum, hoy, matches, nextCode } from '../lib/utils'
import { nuevoPDF } from '../lib/export'
import { Badge, Btn, Card, CardHead, Confirm, DataTable, Empty, Field, Input, Kpi, Modal, PageHead, Select, Textarea, useForm, useToast } from '../components/ui'

const CR = [{ label: 'Inicio', to: '/' }, { label: 'Cotizaciones', to: '/cotizaciones' }]
const TIPOS_ITEM = ['Servicio', 'Mano de obra', 'Material', 'Otro']

export function totales(c) {
  const items = (c.items || []).map((it) => {
    const bruto = Number(it.cantidad || 0) * Number(it.precio || 0)
    const sub = bruto * (1 - Number(it.descuento || 0) / 100)
    return { ...it, subtotal: Math.round(sub * 100) / 100 }
  })
  const subtotal = items.reduce((a, i) => a + i.subtotal, 0)
  const descuento = Math.round(subtotal * (Number(c.descuentoGeneral || 0) / 100) * 100) / 100
  const neto = subtotal - descuento
  const iva = Math.round(neto * (Number(c.alicuotaIva ?? 21) / 100) * 100) / 100
  return { items, subtotal, descuento, neto, iva, total: neto + iva }
}
const vence = (c) => { if (!c.fecha) return ''; const d = new Date(c.fecha + 'T00:00:00'); d.setDate(d.getDate() + Number(c.validezDias || 0)); return d.toISOString().slice(0, 10) }
const estadoReal = (c) => (['Borrador', 'Enviada'].includes(c.estado) && vence(c) && vence(c) < hoy() ? 'Vencida' : c.estado)

// ---------------- Lista ----------------
export function Cotizaciones() {
  const { data, empresa } = useApp()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [est, setEst] = useState('')
  const rows = data.cotizaciones.map((c) => ({ ...c, _estado: estadoReal(c), _total: totales(c).total }))
    .filter((c) => (!est || c._estado === est) && matches(q, c.codigo, c.titulo, nombre(data.clientes, c.clienteId)))
  const todas = data.cotizaciones.map((c) => ({ e: estadoReal(c), t: totales(c).total }))
  const abiertas = todas.filter((x) => ['Borrador', 'Enviada'].includes(x.e))
  const decididas = todas.filter((x) => ['Aceptada', 'Rechazada'].includes(x.e))
  const aceptadas = todas.filter((x) => x.e === 'Aceptada')
  return (
    <>
      <PageHead crumbs={CR.slice(0, 1).concat({ label: 'Cotizaciones' })} title="Cotizaciones" desc="Presupuestos para clientes con servicios, mano de obra y materiales. Cuando el cliente acepta, se convierten en contrato y proyecto.">
        <Btn variant="primary" icon={Plus} to="/cotizaciones/nueva">Nueva cotización</Btn>
      </PageHead>
      <div className="stack">
        <div className="grid g4">
          <Kpi label="Abiertas" value={abiertas.length} sub={fmtMoney(abiertas.reduce((a, x) => a + x.t, 0), empresa.moneda)} />
          <Kpi label="Aceptadas" value={aceptadas.length} tone="good" sub={fmtMoney(aceptadas.reduce((a, x) => a + x.t, 0), empresa.moneda)} />
          <Kpi label="Tasa de aceptación" value={decididas.length ? `${Math.round((aceptadas.length / decididas.length) * 100)}%` : '—'} tone="neutral" sub="Sobre aceptadas + rechazadas" />
          <Kpi label="Vencidas sin respuesta" value={todas.filter((x) => x.e === 'Vencida').length} tone="warning" />
        </div>
        <Card>
          <div className="toolbar">
            <Field label="Buscar" className="grow"><Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Código, título o cliente…" /></Field>
            <Field label="Estado"><Select placeholder="Todos" value={est} onChange={(e) => setEst(e.target.value)} options={ESTADOS_COTIZACION} /></Field>
          </div>
          <DataTable rows={rows} exportTitle="Cotizaciones" onRow={(r) => nav(`/cotizaciones/${r.id}`)} initialSort={{ key: 'codigo', dir: 'desc' }}
            empty={data.cotizaciones.length ? 'Sin resultados.' : 'Todavía no hay cotizaciones. Creá la primera con «Nueva cotización».'}
            columns={[
              { key: 'codigo', label: 'Número' },
              { key: 'titulo', label: 'Cotización', primary: true },
              { key: 'cliente', label: 'Cliente', value: (r) => nombre(data.clientes, r.clienteId) },
              { key: 'fecha', label: 'Fecha', render: (r) => fmtDate(r.fecha), value: (r) => r.fecha },
              { key: 'vence', label: 'Vence', render: (r) => fmtDate(vence(r)), value: (r) => vence(r) },
              { key: '_total', label: 'Total', right: true, render: (r) => <b>{fmtMoney(r._total, empresa.moneda)}</b> },
              { key: '_estado', label: 'Estado', render: (r) => <Badge>{r._estado}</Badge> },
            ]} />
        </Card>
      </div>
    </>
  )
}

// ---------------- Formulario ----------------
export function CotizacionForm() {
  const { id } = useParams()
  const { data, add, update, empresa } = useApp()
  const nav = useNavigate()
  const toast = useToast()
  const actual = data.cotizaciones.find((c) => c.id === id)
  const qs = new URLSearchParams(location.hash.split('?')[1] || '')
  const f = useForm(actual || {
    clienteId: qs.get('cliente') || '', proyectoId: '', titulo: '', fecha: hoy(), validezDias: empresa.validezCotizacion ?? 15,
    items: [{ tipo: 'Servicio', descripcion: '', cantidad: 1, unidad: 'Unidad', precio: '', descuento: 0 }],
    descuentoGeneral: 0, alicuotaIva: empresa.ivaDefecto ?? 21, condicionVenta: CONDICIONES_VENTA[0], formaPago: '50% de anticipo y 50% al finalizar', plazo: '',
    alcance: '', condiciones: 'Precios en pesos argentinos. Los materiales están sujetos a disponibilidad. La garantía de mano de obra es de 6 meses desde la finalización.', estado: 'Borrador',
  })
  const [pickMat, setPickMat] = useState(false)
  const t = totales(f.v)
  const items = f.v.items
  const setItem = (i, p) => f.setV({ ...f.v, items: items.map((it, j) => (j === i ? { ...it, ...p } : it)) })
  const mover = (i, d) => { const l = [...items]; const j = i + d; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; f.setV({ ...f.v, items: l }) }
  const guardar = () => {
    if (!f.validar({ clienteId: 'Seleccioná un cliente.', titulo: 'Poné un título (ej.: Instalación de 2 cargadores).' })) return
    const ok = items.filter((i) => i.descripcion.trim())
    if (!ok.length) return toast('Agregá al menos un ítem con descripción.', 'error')
    const malo = ok.findIndex((i) => !(Number(i.cantidad) > 0) || !(Number(i.precio || 0) >= 0) || !(Number(i.descuento || 0) >= 0 && Number(i.descuento || 0) <= 100))
    if (malo >= 0) return toast(`Revisá el ítem «${ok[malo].descripcion}»: la cantidad tiene que ser mayor que 0, el precio no puede ser negativo y el descuento va de 0 a 100 %.`, 'error')
    if (!(Number(f.v.descuentoGeneral || 0) >= 0 && Number(f.v.descuentoGeneral || 0) <= 100)) return toast('El descuento general va de 0 a 100 %.', 'error')
    if (!(Number(f.v.validezDias) >= 1)) return f.setErrs({ validezDias: 'Tiene que ser al menos 1 día.' })
    const v = { ...f.v, items: ok.map((i) => ({ ...i, cantidad: Number(i.cantidad) || 0, precio: Number(i.precio) || 0, descuento: Number(i.descuento) || 0 })), total: t.total }
    if (actual) { update('cotizaciones', id, v, 'Edición de cotización'); toast('Cotización guardada.'); nav(`/cotizaciones/${id}`) }
    else { const r = add('cotizaciones', { ...v, codigo: nextCode(data.cotizaciones, 'COT-') }, 'Creación de cotización'); toast(`Cotización ${r.codigo} creada.`); nav(`/cotizaciones/${r.id}`) }
  }
  return (
    <>
      <PageHead crumbs={[...CR, { label: actual ? actual.codigo : 'Nueva' }]} title={actual ? `Editar ${actual.codigo}` : 'Nueva cotización'} desc="Los montos se calculan solos. Podés traer materiales del inventario con su precio." />
      <div className="stack">
        <Card pad>
          <div className="grid g3">
            <Field label="Cliente" req err={f.errs.clienteId}><Select placeholder="Seleccionar…" value={f.v.clienteId} onChange={f.set('clienteId')} options={data.clientes.filter((c) => c.activo !== false).map((c) => ({ value: c.id, label: c.nombre }))} /></Field>
            <Field label="Título" req err={f.errs.titulo} className="span2"><Input value={f.v.titulo} onChange={f.set('titulo')} placeholder="Ej.: Instalación de 2 cargadores de 7 kW" /></Field>
            <Field label="Fecha"><Input type="date" value={f.v.fecha} onChange={f.set('fecha')} /></Field>
            <Field label="Válida por (días)" err={f.errs.validezDias} hint={`Vence el ${fmtDate(vence(f.v))}`}><Input type="number" value={f.v.validezDias} onChange={f.set('validezDias')} /></Field>
            <Field label="Proyecto (opcional)"><Select placeholder="Sin vincular" value={f.v.proyectoId} onChange={f.set('proyectoId')} options={data.proyectos.filter((p) => !f.v.clienteId || p.clienteId === f.v.clienteId).map((p) => ({ value: p.id, label: `${p.codigo} · ${p.nombre}` }))} /></Field>
            <Field label="Alcance del trabajo" className="span-all" hint="Se usa también como alcance del contrato."><Textarea value={f.v.alcance} onChange={f.set('alcance')} placeholder="Qué incluye el trabajo, dónde y cómo se hace." /></Field>
          </div>
        </Card>

        <Card>
          <CardHead title="Ítems">
            <Btn size="sm" icon={Package} onClick={() => setPickMat(true)}>Desde inventario</Btn>
            <Btn size="sm" icon={Plus} onClick={() => f.setV({ ...f.v, items: [...items, { tipo: 'Servicio', descripcion: '', cantidad: 1, unidad: 'Unidad', precio: '', descuento: 0 }] })}>Agregar ítem</Btn>
          </CardHead>
          <div className="cot-items">
            <div className="cot-row cot-head"><span>Tipo</span><span>Descripción</span><span>Cant.</span><span>Unidad</span><span>Precio unit.</span><span>Desc. %</span><span className="right">Subtotal</span><span /></div>
            {items.map((it, i) => (
              <div className="cot-row" key={i}>
                <Select value={it.tipo} onChange={(e) => setItem(i, { tipo: e.target.value })} options={TIPOS_ITEM} aria-label="Tipo" />
                <div>
                  <Input value={it.descripcion} onChange={(e) => setItem(i, { descripcion: e.target.value })} placeholder={it.tipo === 'Servicio' ? 'Ej.: Instalación de cargador' : 'Descripción'} list={`tipos-${i}`} aria-label="Descripción" />
                  {it.tipo === 'Servicio' && <datalist id={`tipos-${i}`}>{TIPOS_SERVICIO.map((x) => <option key={x} value={x} />)}</datalist>}
                </div>
                <Input type="number" min="0" inputMode="decimal" value={it.cantidad} onChange={(e) => setItem(i, { cantidad: e.target.value })} aria-label="Cantidad" />
                <Input value={it.unidad} onChange={(e) => setItem(i, { unidad: e.target.value })} aria-label="Unidad" />
                <Input type="number" min="0" inputMode="decimal" value={it.precio} onChange={(e) => setItem(i, { precio: e.target.value })} aria-label="Precio unitario" />
                <Input type="number" min="0" max="100" inputMode="decimal" value={it.descuento} onChange={(e) => setItem(i, { descuento: e.target.value })} aria-label="Descuento" />
                <b className="right mono cot-sub">{fmtMoney(t.items[i]?.subtotal, empresa.moneda)}</b>
                <span className="row" style={{ gap: 0, flexWrap: 'nowrap' }}>
                  <Btn size="sm" variant="ghost" onClick={() => mover(i, -1)} aria-label="Subir">↑</Btn>
                  <Btn size="sm" variant="ghost" icon={Trash2} onClick={() => f.setV({ ...f.v, items: items.filter((_, j) => j !== i) })} aria-label="Quitar" />
                </span>
              </div>
            ))}
          </div>
          <div className="cot-totales">
            <div><span>Subtotal</span><b className="mono">{fmtMoney(t.subtotal, empresa.moneda)}</b></div>
            <div><span>Descuento general <Input type="number" min="0" max="100" value={f.v.descuentoGeneral} onChange={f.set('descuentoGeneral')} style={{ width: 70, height: 30, display: 'inline-block', marginLeft: 6 }} /> %</span><b className="mono">− {fmtMoney(t.descuento, empresa.moneda)}</b></div>
            <div><span>Neto</span><b className="mono">{fmtMoney(t.neto, empresa.moneda)}</b></div>
            <div><span>IVA <Select value={f.v.alicuotaIva} onChange={f.set('alicuotaIva')} options={ALICUOTAS.map((a) => ({ value: a.v, label: a.l }))} style={{ width: 150, height: 30, display: 'inline-block', marginLeft: 6 }} /></span><b className="mono">{fmtMoney(t.iva, empresa.moneda)}</b></div>
            <div className="total"><span>Total</span><b className="mono">{fmtMoney(t.total, empresa.moneda)}</b></div>
          </div>
        </Card>

        <Card pad>
          <div className="grid g3">
            <Field label="Condición de venta"><Select value={f.v.condicionVenta} onChange={f.set('condicionVenta')} options={CONDICIONES_VENTA} /></Field>
            <Field label="Forma de pago"><Input value={f.v.formaPago} onChange={f.set('formaPago')} /></Field>
            <Field label="Plazo de ejecución"><Input value={f.v.plazo} onChange={f.set('plazo')} placeholder="Ej.: 10 días hábiles" /></Field>
            <Field label="Condiciones y observaciones" className="span-all"><Textarea value={f.v.condiciones} onChange={f.set('condiciones')} /></Field>
          </div>
          <div className="row" style={{ marginTop: 16 }}><Btn variant="primary" onClick={guardar}>Guardar cotización</Btn><Btn onClick={() => nav(-1)}>Cancelar</Btn></div>
        </Card>
      </div>
      {pickMat && <ElegirMateriales onClose={() => setPickMat(false)} onElegir={(mats) => { f.setV({ ...f.v, items: [...items.filter((i) => i.descripcion.trim()), ...mats.map((m) => ({ tipo: 'Material', descripcion: m.nombre, materialId: m.id, cantidad: 1, unidad: m.unidad || 'Unidad', precio: Number(m.valorUnitario || 0), descuento: 0 }))] }); setPickMat(false) }} />}
    </>
  )
}

function ElegirMateriales({ onClose, onElegir }) {
  const { data, empresa } = useApp()
  const [q, setQ] = useState('')
  const [sel, setSel] = useState([])
  const mats = data.materiales.filter((m) => m.activo !== false && matches(q, m.nombre, m.codigo, m.marca))
  return (
    <Modal title="Agregar materiales del inventario" onClose={onClose} footer={<><Btn onClick={onClose}>Cancelar</Btn><Btn variant="primary" disabled={!sel.length} onClick={() => onElegir(data.materiales.filter((m) => sel.includes(m.id)))}>Agregar {sel.length || ''}</Btn></>}>
      <Input type="search" placeholder="Buscar material…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
      <div className="stack" style={{ gap: 4, marginTop: 10, maxHeight: 380, overflowY: 'auto' }}>
        {mats.map((m) => (
          <label key={m.id} className="check" style={{ padding: '6px 2px' }}>
            <input type="checkbox" checked={sel.includes(m.id)} onChange={() => setSel(sel.includes(m.id) ? sel.filter((x) => x !== m.id) : [...sel, m.id])} />
            <span className="grow">{m.nombre} <span className="muted small">{m.codigo}</span></span>
            <span className="mono small">{fmtMoney(m.valorUnitario, empresa.moneda)}</span>
          </label>
        ))}
        {!mats.length && <Empty>No hay materiales que coincidan.</Empty>}
      </div>
    </Modal>
  )
}

// ---------------- Detalle ----------------
export function CotizacionDetalle() {
  const { id } = useParams()
  const { data, usuario, add, update, remove, empresa, branding } = useApp()
  const nav = useNavigate()
  const toast = useToast()
  const [rechazar, setRechazar] = useState(false)
  const [convertir, setConvertir] = useState(false)
  const c = data.cotizaciones.find((x) => x.id === id)
  const t = useMemo(() => (c ? totales(c) : null), [c])
  if (!c) return <Empty>Cotización no encontrada.</Empty>
  const cliente = data.clientes.find((x) => x.id === c.clienteId)
  const estado = estadoReal(c)
  const contrato = c.contratoId && data.documentos.find((d) => d.id === c.contratoId)
  const m = (v) => fmtMoney(v, empresa.moneda)
  const editable = ['Borrador', 'Enviada', 'Vencida'].includes(estado)

  const pdf = async () => {
    const p = await nuevoPDF(empresa, `Cotización ${c.codigo}`, `${c.titulo} · ${fmtDate(c.fecha)} · válida hasta ${fmtDate(vence(c))}`)
    p.campos2([['Cliente', cliente?.nombre], ['CUIT', cliente?.cuit], ['Contacto', cliente?.contacto], ['Dirección', [cliente?.direccion, cliente?.localidad].filter(Boolean).join(', ')]])
    if (c.alcance) p.campo('Alcance del trabajo', c.alcance)
    p.tabla(['Descripción', 'Cant.', 'Unidad', 'Precio unit.', 'Desc.', 'Subtotal'], t.items.map((i) => [i.descripcion, fmtNum(i.cantidad), i.unidad || '', m(i.precio), i.descuento ? `${i.descuento}%` : '', m(i.subtotal)]))
    const filas = [['Subtotal', m(t.subtotal)], ...(t.descuento ? [[`Descuento ${c.descuentoGeneral}%`, `− ${m(t.descuento)}`]] : []), ['Neto', m(t.neto)], [`IVA ${c.alicuotaIva}%`, m(t.iva)], ['TOTAL', m(t.total)]]
    for (const [l, v] of filas) { p.salto(7); p.doc.setFont('helvetica', l === 'TOTAL' ? 'bold' : 'normal'); p.doc.setFontSize(l === 'TOTAL' ? 12 : 10); p.doc.text(l, p.W - 80, p.y); p.doc.text(v, p.W - 14, p.y, { align: 'right' }); p.y += l === 'TOTAL' ? 8 : 6 }
    p.y += 4
    p.campos2([['Condición de venta', c.condicionVenta], ['Forma de pago', c.formaPago], ['Plazo de ejecución', c.plazo || '—'], ['Validez', `${c.validezDias} días (hasta ${fmtDate(vence(c))})`]])
    if (c.condiciones) p.campo('Condiciones', c.condiciones)
    p.y += 8; p.salto(20); p.doc.setDrawColor(150); p.doc.line(14, p.y + 10, 84, p.y + 10); p.doc.setFontSize(8); p.doc.text(`${branding.nombre} — ${usuario.nombre}`, 14, p.y + 14)
    p.guardar(`cotizacion-${c.codigo}`)
  }
  const texto = `Hola${cliente?.contacto ? ' ' + cliente.contacto.split(' ')[0] : ''}, te enviamos la cotización ${c.codigo} — ${c.titulo} por ${m(t.total)} (IVA incluido), válida hasta el ${fmtDate(vence(c))}. Cualquier consulta, estamos a disposición. ${empresa.razonSocial}`
  const tel = String(cliente?.telefono || '').replace(/\D/g, '')

  const crearContrato = ({ conProyecto }) => {
    let proyectoId = c.proyectoId
    if (conProyecto && !proyectoId) {
      const pr = add('proyectos', { codigo: nextCode(data.proyectos, 'PRY-'), nombre: c.titulo, clienteId: c.clienteId, direccion: cliente?.direccion || '', fechaInicio: hoy(), estado: 'Planificación', presupuesto: t.total, descripcion: c.alcance, cotizacionId: c.id }, 'Alta de proyecto desde cotización')
      proyectoId = pr.id
    }
    const detalle = t.items.map((i) => `• ${i.descripcion} — ${fmtNum(i.cantidad)} ${i.unidad || ''}`).join('\n')
    const cuerpo = `Entre ${empresa.razonSocial} (CUIT ${empresa.cuit}), con domicilio en ${empresa.direccion}, en adelante "EL PRESTADOR", y ${cliente?.nombre || '[CLIENTE]'}${cliente?.cuit ? ` (CUIT ${cliente.cuit})` : ''}, en adelante "EL CLIENTE", se acuerda:

1. OBJETO. EL PRESTADOR realizará los trabajos detallados en la cotización ${c.codigo} («${c.titulo}»), que forma parte de este contrato: ${c.alcance || ''}
${detalle}
2. MONTO. El precio total es de ${m(t.total)} (IVA incluido), con condición de venta ${c.condicionVenta}. Forma de pago: ${c.formaPago || 'a convenir'}.
3. PLAZO. ${c.plazo ? `El plazo estimado de ejecución es de ${c.plazo}.` : 'El plazo se acordará al inicio de los trabajos.'}
4. CONDICIONES. ${c.condiciones || ''}
5. JURISDICCIÓN. Para cualquier controversia las partes se someten a los tribunales ordinarios de la ciudad de Rosario.`
    const doc = add('documentos', { codigo: nextCode(data.documentos, 'DOC-'), tipo: 'Contrato de servicio', titulo: `Contrato — ${c.titulo}`, clienteId: c.clienteId, proyectoId, cotizacionId: c.id, alcance: c.alcance || c.titulo, monto: t.total, condicionesPago: c.formaPago, vigenciaDesde: hoy(), vigenciaHasta: '', cuerpo, estado: 'Pendiente de firma', partes: [{ rol: 'Cliente', firma: null }, { rol: 'Representante de Sieler', firma: null }] }, 'Contrato generado desde cotización')
    update('cotizaciones', c.id, { estado: 'Aceptada', aceptadaEn: c.aceptadaEn || hoy(), contratoId: doc.id, proyectoId }, 'Cotización convertida en contrato')
    toast('Contrato creado y listo para firmar.')
    nav(`/contratos/${doc.id}`)
  }

  return (
    <>
      <PageHead crumbs={[...CR, { label: c.codigo }]} title={c.titulo} desc={`${c.codigo} · ${cliente?.nombre || ''}`}>
        <Btn icon={FileText} onClick={pdf}>PDF</Btn>
        {editable && <Btn icon={Pencil} to={`/cotizaciones/${id}/editar`}>Editar</Btn>}
        <Btn icon={Copy} onClick={() => { const { id: _, codigo, contratoId, aceptadaEn, enviadaEn, motivoRechazo, ...resto } = c; const r = add('cotizaciones', { ...resto, codigo: nextCode(data.cotizaciones, 'COT-'), fecha: hoy(), estado: 'Borrador', titulo: c.titulo + ' (copia)' }, 'Duplicación de cotización'); nav(`/cotizaciones/${r.id}`) }}>Duplicar</Btn>
      </PageHead>
      <div className="stack">
        <Card pad className="cot-estado">
          <div className="row">
            <div className="grow"><span className="muted small">Estado</span><div><Badge>{estado}</Badge>{c.enviadaEn && <span className="muted small"> · enviada el {fmtDate(c.enviadaEn)}</span>}{c.aceptadaEn && <span className="muted small"> · aceptada el {fmtDate(c.aceptadaEn)}</span>}</div></div>
            {['Borrador', 'Vencida'].includes(estado) && <Btn icon={Send} onClick={() => update('cotizaciones', id, { estado: 'Enviada', enviadaEn: hoy(), ...(estado === 'Vencida' ? { fecha: hoy() } : {}) }, 'Cotización enviada')}>{estado === 'Vencida' ? 'Renovar y marcar enviada' : 'Marcar como enviada'}</Btn>}
            {['Borrador', 'Enviada'].includes(estado) && <>
              <Btn variant="primary" icon={CheckCircle2} onClick={() => setConvertir(true)}>Aceptada → contrato</Btn>
              <Btn variant="danger" icon={XCircle} onClick={() => setRechazar(true)}>Rechazada</Btn>
            </>}
            {estado === 'Aceptada' && !contrato && <Btn variant="primary" icon={FileSignature} onClick={() => setConvertir(true)}>Generar contrato</Btn>}
            {contrato && <Btn icon={FileSignature} to={`/contratos/${contrato.id}`}>Ver contrato {contrato.codigo}</Btn>}
            {c.proyectoId && <Btn icon={FolderPlus} to={`/proyectos/${c.proyectoId}`}>Ver proyecto</Btn>}
          </div>
          {c.motivoRechazo && <div className="small" style={{ marginTop: 8 }}>Motivo del rechazo: {c.motivoRechazo}</div>}
          <div className="row" style={{ marginTop: 12 }}>
            <span className="muted small">Enviar al cliente:</span>
            {tel && <a className="btn sm" href={`https://wa.me/${tel.startsWith('54') ? tel : '54' + tel}?text=${encodeURIComponent(texto)}`} target="_blank" rel="noreferrer"><MessageCircle size={15} />WhatsApp</a>}
            {cliente?.email && <a className="btn sm" href={`mailto:${cliente.email}?subject=${encodeURIComponent(`Cotización ${c.codigo} — ${c.titulo}`)}&body=${encodeURIComponent(texto)}`}><Mail size={15} />Email</a>}
            <span className="muted small">Descargá el PDF y adjuntalo.</span>
          </div>
        </Card>

        <Card className="cot-doc">
          <div className="cot-doc-head">
            <div><div className="muted small">Para</div><b>{cliente?.nombre}</b><div className="small muted">{[cliente?.cuit && `CUIT ${cliente.cuit}`, cliente?.contacto].filter(Boolean).join(' · ')}</div></div>
            <div className="right"><div className="muted small">Fecha · Válida hasta</div><b>{fmtDate(c.fecha)} · {fmtDate(vence(c))}</b></div>
          </div>
          {c.alcance && <div className="card-pad" style={{ whiteSpace: 'pre-wrap', paddingBottom: 0 }}>{c.alcance}</div>}
          <DataTable rows={t.items.map((i, k) => ({ ...i, id: String(k) }))} columns={[
            { key: 'descripcion', label: 'Descripción', primary: true, render: (i) => <span>{i.descripcion} <span className="muted small">{i.tipo}</span></span> },
            { key: 'cantidad', label: 'Cant.', right: true, render: (i) => `${fmtNum(i.cantidad)} ${i.unidad || ''}` },
            { key: 'precio', label: 'Precio unit.', right: true, render: (i) => m(i.precio) },
            { key: 'descuento', label: 'Desc.', right: true, render: (i) => (i.descuento ? `${i.descuento}%` : '—') },
            { key: 'subtotal', label: 'Subtotal', right: true, render: (i) => m(i.subtotal) },
          ]} />
          <div className="cot-totales">
            <div><span>Subtotal</span><b className="mono">{m(t.subtotal)}</b></div>
            {t.descuento > 0 && <div><span>Descuento {c.descuentoGeneral}%</span><b className="mono">− {m(t.descuento)}</b></div>}
            <div><span>IVA {c.alicuotaIva}%</span><b className="mono">{m(t.iva)}</b></div>
            <div className="total"><span>Total</span><b className="mono">{m(t.total)}</b></div>
          </div>
          <div className="card-pad dl" style={{ borderTop: '1px solid var(--border)' }}>
            <div><span>Condición de venta</span><b>{c.condicionVenta}</b></div>
            <div><span>Forma de pago</span><b>{c.formaPago || '—'}</b></div>
            <div><span>Plazo de ejecución</span><b>{c.plazo || '—'}</b></div>
            {c.condiciones && <div style={{ gridColumn: '1/-1' }}><span>Condiciones</span><b style={{ whiteSpace: 'pre-wrap' }}>{c.condiciones}</b></div>}
          </div>
        </Card>
        {estado === 'Borrador' && puede(usuario, 'cotizaciones') && <div><Btn variant="ghost" icon={Trash2} onClick={() => { if (confirm('¿Eliminar este borrador?')) { remove('cotizaciones', id, 'Eliminación de cotización'); nav('/cotizaciones') } }}>Eliminar borrador</Btn></div>}
      </div>
      {rechazar && <Confirm danger title="Cotización rechazada" okLabel="Marcar rechazada" text={c.titulo} pedirMotivo="Motivo (precio, plazo, eligió otro proveedor…)" onCancel={() => setRechazar(false)} onOk={(mo) => { update('cotizaciones', id, { estado: 'Rechazada', motivoRechazo: mo }, 'Cotización rechazada', mo); setRechazar(false) }} />}
      {convertir && <ConvertirModal c={c} onClose={() => setConvertir(false)} onOk={(o) => { setConvertir(false); crearContrato(o) }} />}
    </>
  )
}

function ConvertirModal({ c, onClose, onOk }) {
  const [conProyecto, setConProyecto] = useState(!c.proyectoId)
  return (
    <Modal title="El cliente aceptó la cotización" onClose={onClose} footer={<><Btn onClick={onClose}>Cancelar</Btn><Btn variant="primary" icon={FileSignature} onClick={() => onOk({ conProyecto })}>Crear contrato</Btn></>}>
      <div className="stack">
        <p style={{ margin: 0 }}>Se genera un <b>contrato de servicio</b> con el alcance, los ítems, el monto y las condiciones de la cotización, listo para que firmen el cliente y Sieler.</p>
        {!c.proyectoId ? <label className="check"><input type="checkbox" checked={conProyecto} onChange={(e) => setConProyecto(e.target.checked)} />Crear también el proyecto (con el total como presupuesto)</label> : <span className="muted small">Ya está vinculada a un proyecto.</span>}
      </div>
    </Modal>
  )
}
