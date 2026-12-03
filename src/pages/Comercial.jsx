import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Plus, Pencil, Power, FileText, Ban, PenLine, Send, Copy } from 'lucide-react'
import { useApp } from '../lib/store'
import { nombre } from '../lib/domain'
import { REGLAS, CONDICIONES_IVA, TIPOS_PERSONA, PROVINCIAS, LETRAS, TIPOS_COMPROBANTE, ALICUOTAS, CONDICIONES_VENTA, ESTADOS_COMPROBANTE, TIPOS_DOCUMENTO, SUBTIPOS_PERSONAL, ESTADOS_DOCUMENTO } from '../lib/catalogs'
import { fmtDate, fmtDateTime, fmtMoney, hoy, matches, nextCode, cuitValido } from '../lib/utils'
import { nuevoPDF } from '../lib/export'
import { Badge, Btn, Card, CardHead, Confirm, DataTable, Empty, Field, Input, Kpi, Modal, PageHead, Select, Textarea, useForm, useToast } from '../components/ui'
import { FirmaModal } from './Operacion'

// =============== CLIENTES / PROVEEDORES ===============
const CFG = {
  clientes: { titulo: 'Clientes', sing: 'cliente', desc: 'Personas y empresas a las que Sieler presta servicios.', pref: 'CLI-' },
  proveedores: { titulo: 'Proveedores', sing: 'proveedor', desc: 'Empresas que abastecen materiales y servicios.', pref: 'PRV-' },
}

export function Terceros({ tipo }) {
  const { data } = useApp()
  const nav = useNavigate()
  const c = CFG[tipo]
  const [q, setQ] = useState('')
  const [inact, setInact] = useState(false)
  const [form, setForm] = useState(false)
  const rows = data[tipo].filter((r) => (inact || r.activo !== false) && matches(q, r.nombre, r.cuit, r.contacto, r.email, r.localidad))
  return (
    <>
      <PageHead crumbs={[{ label: 'Inicio', to: '/' }, { label: c.titulo }]} title={c.titulo} desc={c.desc}>
        <Btn variant="primary" icon={Plus} onClick={() => setForm(true)}>Nuevo {c.sing}</Btn>
      </PageHead>
      <Card>
        <div className="toolbar">
          <Field label="Buscar" className="grow"><Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre, CUIT, contacto, localidad…" /></Field>
          <label className="check small" style={{ height: 38 }}><input type="checkbox" checked={inact} onChange={(e) => setInact(e.target.checked)} />Ver dados de baja</label>
        </div>
        <DataTable rows={rows} exportTitle={c.titulo} onRow={(r) => nav(`/${tipo}/${r.id}`)} initialSort={{ key: 'nombre', dir: 'asc' }}
          empty={data[tipo].length ? 'Sin resultados.' : `Todavía no hay ${c.titulo.toLowerCase()}.`}
          columns={[
            { key: 'codigo', label: 'Código' },
            { key: 'nombre', label: 'Nombre / razón social', primary: true, render: (r) => <span>{r.nombre}{r.activo === false && <> <Badge tone="neutral">Baja</Badge></>}</span>, value: (r) => r.nombre },
            { key: 'cuit', label: 'CUIT' },
            { key: 'condicionIva', label: 'Condición IVA' },
            { key: 'contacto', label: 'Contacto' },
            { key: 'telefono', label: 'Teléfono' },
            { key: 'localidad', label: 'Localidad' },
          ]} />
      </Card>
      {form && <TerceroModal tipo={tipo} onClose={() => setForm(false)} />}
    </>
  )
}

function TerceroModal({ tipo, actual, onClose }) {
  const { data, add, update } = useApp()
  const toast = useToast()
  const nav = useNavigate()
  const c = CFG[tipo]
  const f = useForm(actual || { nombre: '', tipoPersona: 'Persona jurídica', cuit: '', condicionIva: '', contacto: '', telefono: '', email: '', direccion: '', localidad: '', provincia: 'Santa Fe', rubro: '', observaciones: '', activo: true })
  const guardar = () => {
    if (!f.validar({ nombre: 'El nombre o razón social es obligatorio.' })) return
    if (f.v.cuit && !/^\d{2}-?\d{8}-?\d$/.test(f.v.cuit.trim())) return f.setErrs({ cuit: 'Formato de CUIT inválido (ej.: 30-12345678-9).' })
    if (f.v.cuit && !cuitValido(f.v.cuit)) return f.setErrs({ cuit: 'El CUIT no es válido: revisá los números (el último dígito no coincide).' })
    if (f.v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.v.email.trim())) return f.setErrs({ email: 'El email no es válido.' })
    const dupCuit = f.v.cuit && data[tipo].find((x) => x.id !== actual?.id && x.cuit && x.cuit.replace(/\D/g, '') === f.v.cuit.replace(/\D/g, ''))
    if (dupCuit) return f.setErrs({ cuit: `Ya existe: ${dupCuit.nombre}.` })
    if (actual) { update(tipo, actual.id, f.v, `Edición de ${c.sing}`); toast(`${c.sing[0].toUpperCase() + c.sing.slice(1)} actualizado correctamente.`) }
    else { const r = add(tipo, { ...f.v, codigo: nextCode(data[tipo], c.pref) }, `Alta de ${c.sing}`); toast(`${c.sing[0].toUpperCase() + c.sing.slice(1)} creado correctamente.`); nav(`/${tipo}/${r.id}`) }
    onClose()
  }
  return (
    <Modal size="lg" title={actual ? `Editar ${actual.nombre}` : `Nuevo ${c.sing}`} onClose={onClose} footer={<><Btn onClick={onClose}>Cancelar</Btn><Btn variant="primary" onClick={guardar}>Guardar</Btn></>}>
      <div className="grid g2">
        <Field label="Nombre / razón social" req err={f.errs.nombre} className="span2"><Input value={f.v.nombre} onChange={f.set('nombre')} /></Field>
        <Field label="Tipo"><Select value={f.v.tipoPersona} onChange={f.set('tipoPersona')} options={TIPOS_PERSONA} /></Field>
        <Field label="CUIT / CUIL" err={f.errs.cuit}><Input value={f.v.cuit} onChange={f.set('cuit')} placeholder="30-12345678-9" inputMode="numeric" /></Field>
        <Field label="Condición frente al IVA"><Select placeholder="Seleccionar…" value={f.v.condicionIva} onChange={f.set('condicionIva')} options={CONDICIONES_IVA} /></Field>
        {tipo === 'proveedores' ? <Field label="Rubro"><Input value={f.v.rubro} onChange={f.set('rubro')} /></Field> : <div />}
        <Field label="Persona de contacto"><Input value={f.v.contacto} onChange={f.set('contacto')} /></Field>
        <Field label="Teléfono"><Input type="tel" value={f.v.telefono} onChange={f.set('telefono')} /></Field>
        <Field label="Email" err={f.errs.email}><Input type="email" value={f.v.email} onChange={f.set('email')} /></Field>
        <Field label="Dirección"><Input value={f.v.direccion} onChange={f.set('direccion')} /></Field>
        <Field label="Localidad"><Input value={f.v.localidad} onChange={f.set('localidad')} /></Field>
        <Field label="Provincia"><Select value={f.v.provincia} onChange={f.set('provincia')} options={PROVINCIAS} /></Field>
        <Field label="Observaciones" className="span2"><Textarea value={f.v.observaciones} onChange={f.set('observaciones')} /></Field>
      </div>
    </Modal>
  )
}

export function TerceroDetalle({ tipo }) {
  const { id } = useParams()
  const { data, update, empresa } = useApp()
  const nav = useNavigate()
  const [edit, setEdit] = useState(false)
  const c = CFG[tipo]
  const r = data[tipo].find((x) => x.id === id)
  if (!r) return <Empty>{c.sing[0].toUpperCase() + c.sing.slice(1)} no encontrado.</Empty>
  const esCli = tipo === 'clientes'
  const proyectos = esCli ? data.proyectos.filter((p) => p.clienteId === id) : []
  const servicios = esCli ? data.servicios.filter((s) => s.clienteId === id) : []
  const facturas = esCli ? data.comprobantes.filter((f) => f.clienteId === id) : []
  const entradas = !esCli ? data.movimientos.filter((m) => m.proveedorId === id) : []
  const facturado = facturas.filter((f) => f.estado !== 'Anulada').reduce((a, f) => a + (f.tipo === 'Nota de Crédito' ? -1 : 1) * Number(f.importeTotal || 0), 0)
  return (
    <>
      <PageHead crumbs={[{ label: 'Inicio', to: '/' }, { label: c.titulo, to: `/${tipo}` }, { label: r.codigo || r.nombre }]} title={r.nombre} desc={[r.cuit && `CUIT ${r.cuit}`, r.condicionIva].filter(Boolean).join(' · ')}>
        <Btn icon={Pencil} onClick={() => setEdit(true)}>Editar</Btn>
        <Btn icon={Power} onClick={() => update(tipo, id, { activo: r.activo === false }, r.activo === false ? `Reactivación de ${c.sing}` : `Baja de ${c.sing}`)}>{r.activo === false ? 'Reactivar' : 'Dar de baja'}</Btn>
      </PageHead>
      <div className="stack">
        <Card pad>
          <div className="dl">
            <div><span>Contacto</span><b>{r.contacto || '—'}</b></div>
            <div><span>Teléfono</span><b>{r.telefono ? <a href={`tel:${r.telefono}`}>{r.telefono}</a> : '—'}</b></div>
            <div><span>Email</span><b>{r.email ? <a href={`mailto:${r.email}`}>{r.email}</a> : '—'}</b></div>
            <div><span>Dirección</span><b>{[r.direccion, r.localidad, r.provincia].filter(Boolean).join(', ') || '—'}</b></div>
            {r.rubro && <div><span>Rubro</span><b>{r.rubro}</b></div>}
            {esCli && <div><span>Facturado</span><b>{fmtMoney(facturado, empresa.moneda)}</b></div>}
            {r.observaciones && <div style={{ gridColumn: '1/-1' }}><span>Observaciones</span><b>{r.observaciones}</b></div>}
          </div>
        </Card>
        {esCli ? <>
          <Card><CardHead title={`Cotizaciones (${data.cotizaciones.filter((x) => x.clienteId === id).length})`}><Btn size="sm" icon={Plus} to={`/cotizaciones/nueva?cliente=${id}`}>Nueva cotización</Btn></CardHead>
            <DataTable rows={data.cotizaciones.filter((x) => x.clienteId === id)} onRow={(x) => nav(`/cotizaciones/${x.id}`)} empty="Sin cotizaciones." columns={[{ key: 'codigo', label: 'Número' }, { key: 'titulo', label: 'Cotización', primary: true }, { key: 'total', label: 'Total', right: true, render: (x) => fmtMoney(x.total, empresa.moneda) }, { key: 'estado', label: 'Estado', render: (x) => <Badge>{x.estado}</Badge> }]} /></Card>
          <Card><CardHead title={`Proyectos (${proyectos.length})`}><Btn size="sm" icon={Plus} to="/proyectos/nuevo">Nuevo</Btn></CardHead>
            <DataTable rows={proyectos} onRow={(x) => nav(`/proyectos/${x.id}`)} empty="Sin proyectos." columns={[{ key: 'codigo', label: 'Código' }, { key: 'nombre', label: 'Proyecto', primary: true }, { key: 'estado', label: 'Estado', render: (x) => <Badge>{x.estado}</Badge> }]} /></Card>
          <Card><CardHead title={`Servicios (${servicios.length})`} />
            <DataTable rows={servicios} onRow={(x) => nav(`/servicios/${x.id}`)} empty="Sin servicios." columns={[{ key: 'codigo', label: 'Código' }, { key: 'tipo', label: 'Servicio', primary: true }, { key: 'fecha', label: 'Fecha', render: (x) => fmtDate(x.fecha) }, { key: 'estado', label: 'Estado', render: (x) => <Badge>{x.estado}</Badge> }]} /></Card>
          <Card><CardHead title={`Comprobantes (${facturas.length})`} />
            <DataTable rows={facturas} empty="Sin comprobantes." columns={[{ key: 'n', label: 'Comprobante', primary: true, value: (x) => `${x.tipo} ${x.letra} ${x.puntoVenta}-${x.numero}` }, { key: 'fecha', label: 'Fecha', render: (x) => fmtDate(x.fechaEmision) }, { key: 't', label: 'Total', right: true, render: (x) => fmtMoney(x.importeTotal, empresa.moneda) }, { key: 'estado', label: 'Estado', render: (x) => <Badge>{x.estado}</Badge> }]} /></Card>
        </> : (
          <Card><CardHead title={`Entradas de mercadería (${entradas.length})`} />
            <DataTable rows={entradas} empty="Sin entradas de este proveedor." columns={[{ key: 'fecha', label: 'Fecha', render: (x) => fmtDate(x.fecha) }, { key: 'm', label: 'Material', primary: true, value: (x) => nombre(data.materiales, x.materialId) }, { key: 'cantidad', label: 'Cantidad', right: true }, { key: 'comprobante', label: 'Factura / remito' }]} /></Card>
        )}
      </div>
      {edit && <TerceroModal tipo={tipo} actual={r} onClose={() => setEdit(false)} />}
    </>
  )
}

// =============== FACTURACIÓN ===============
const nroComp = (c) => `${c.tipo} ${c.letra} ${String(c.puntoVenta).padStart(4, '0')}-${String(c.numero).padStart(8, '0')}`

export function Facturacion() {
  const { data, empresa, update } = useApp()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [est, setEst] = useState('')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [anular, setAnular] = useState(null)
  const rows = data.comprobantes.filter((c) => (!est || c.estado === est) && (!desde || c.fechaEmision >= desde) && (!hasta || c.fechaEmision <= hasta) && matches(q, nroComp(c), nombre(data.clientes, c.clienteId), c.concepto, c.cae))
  const signo = (c) => (c.tipo === 'Nota de Crédito' ? -1 : 1)
  const validas = rows.filter((c) => c.estado !== 'Anulada' && c.estado !== 'Borrador')
  const total = validas.reduce((a, c) => a + signo(c) * Number(c.importeTotal || 0), 0)
  const iva = validas.reduce((a, c) => a + signo(c) * Number(c.importeIva || 0), 0)
  const cobrado = validas.filter((c) => c.estado === 'Cobrada').reduce((a, c) => a + signo(c) * Number(c.importeTotal || 0), 0)
  return (
    <>
      <PageHead crumbs={[{ label: 'Inicio', to: '/' }, { label: 'Facturación' }]} title="Facturación" desc="Registro de los comprobantes emitidos por fuera del sistema (facturador de ARCA, controlador fiscal o estudio contable), para informes y trazabilidad.">
        <Btn variant="primary" icon={Plus} to="/facturacion/nuevo">Nuevo comprobante</Btn>
      </PageHead>
      <div className="stack">
        <div className="grid g4">
          <Kpi label="Total facturado" value={fmtMoney(total, empresa.moneda)} />
          <Kpi label="IVA" value={fmtMoney(iva, empresa.moneda)} tone="neutral" />
          <Kpi label="Cobrado" value={fmtMoney(cobrado, empresa.moneda)} tone="good" />
          <Kpi label="Pendiente de cobro" value={fmtMoney(total - cobrado, empresa.moneda)} tone="warning" />
        </div>
        <Card>
          <div className="toolbar">
            <Field label="Buscar" className="grow"><Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Número, cliente, concepto, CAE…" /></Field>
            <Field label="Estado"><Select placeholder="Todos" value={est} onChange={(e) => setEst(e.target.value)} options={ESTADOS_COMPROBANTE} /></Field>
            <Field label="Desde"><Input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></Field>
            <Field label="Hasta"><Input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} /></Field>
          </div>
          <DataTable rows={rows} exportTitle="Comprobantes de venta" initialSort={{ key: 'fechaEmision', dir: 'desc' }} onRow={(r) => nav(`/facturacion/${r.id}/editar`)}
            empty={data.comprobantes.length ? 'Sin resultados.' : 'Todavía no hay comprobantes registrados.'}
            columns={[
              { key: 'fechaEmision', label: 'Fecha', render: (r) => fmtDate(r.fechaEmision), value: (r) => r.fechaEmision },
              { key: 'nro', label: 'Comprobante', primary: true, value: nroComp },
              { key: 'cliente', label: 'Cliente', value: (r) => nombre(data.clientes, r.clienteId) },
              { key: 'concepto', label: 'Concepto' },
              { key: 'importeNeto', label: 'Neto', right: true, value: (r) => Number(r.importeNeto), render: (r) => fmtMoney(r.importeNeto, empresa.moneda) },
              { key: 'importeTotal', label: 'Total', right: true, value: (r) => Number(r.importeTotal), render: (r) => <b>{fmtMoney(r.importeTotal, empresa.moneda)}</b> },
              { key: 'estado', label: 'Estado', render: (r) => <Badge>{r.estado}</Badge>, value: (r) => r.estado },
              { key: 'acc', label: '', acts: true, noExport: true, sortable: false, render: (r) => (
                <span className="row" onClick={(e) => e.stopPropagation()}>
                  <Btn size="sm" icon={FileText} onClick={() => pdfComprobante(r, data, empresa)}>PDF</Btn>
                  {r.estado === 'Emitida' && <Btn size="sm" onClick={() => update('comprobantes', r.id, { estado: 'Cobrada', fechaCobro: hoy() }, 'Comprobante cobrado')}>Cobrada</Btn>}
                  {r.estado !== 'Anulada' && <Btn size="sm" variant="ghost" icon={Ban} onClick={() => setAnular(r)} aria-label="Anular" />}
                </span>) },
            ]} />
        </Card>
      </div>
      {anular && <Confirm danger title="Anular comprobante" okLabel="Anular" text={nroComp(anular)} pedirMotivo="Motivo de la anulación" onCancel={() => setAnular(null)}
        onOk={(m) => { update('comprobantes', anular.id, { estado: 'Anulada', motivoAnulacion: m }, 'Anulación de comprobante de venta', m); setAnular(null) }} />}
    </>
  )
}

async function pdfComprobante(c, data, empresa) {
  const cli = data.clientes.find((x) => x.id === c.clienteId)
  const p = await nuevoPDF(empresa, nroComp(c), `Registro interno — no válido como factura. Emitido el ${fmtDate(c.fechaEmision)}`)
  p.campos2([['Cliente', cli?.nombre], ['CUIT', cli?.cuit], ['Condición IVA', cli?.condicionIva], ['Condición de venta', c.condicionVenta], ['Proyecto', c.proyectoId ? nombre(data.proyectos, c.proyectoId) : '—'], ['Servicio', c.servicioId ? nombre(data.servicios, c.servicioId, 'codigo') : '—']])
  p.campo('Concepto', c.concepto)
  p.tabla(['Neto', `IVA (${c.alicuotaIva}%)`, 'Total'], [[fmtMoney(c.importeNeto, empresa.moneda), fmtMoney(c.importeIva, empresa.moneda), fmtMoney(c.importeTotal, empresa.moneda)]])
  p.campos2([['CAE', c.cae || '—'], ['Vencimiento CAE', fmtDate(c.fechaVencimientoCae)], ['Estado', c.estado], ['Registrado por', nombre(data.usuarios, c.creadoPor)]])
  if (c.observaciones) p.campo('Observaciones', c.observaciones)
  p.guardar(nroComp(c))
}

export function ComprobanteForm() {
  const { id } = useParams()
  const { data, add, update, empresa } = useApp()
  const nav = useNavigate()
  const toast = useToast()
  const actual = data.comprobantes.find((c) => c.id === id)
  const pv = String(empresa.puntosVenta || '').split(',')[0].trim()
  const f = useForm(actual || { clienteId: '', tipo: 'Factura', letra: '', condicionVenta: 'Contado', puntoVenta: pv, numero: '', fechaEmision: hoy(), proyectoId: '', servicioId: '', concepto: '', importeNeto: '', alicuotaIva: 21, cae: '', fechaVencimientoCae: '', estado: 'Emitida', observaciones: '' })
  const neto = Number(f.v.importeNeto) || 0
  const iva = f.v.letra === 'C' ? 0 : Math.round((Number(f.v.alicuotaIva) / 100) * neto * 100) / 100
  const cli = data.clientes.find((c) => c.id === f.v.clienteId)
  const sugerirLetra = (cid) => {
    const c = data.clientes.find((x) => x.id === cid)
    if (empresa.condicionIva === 'Monotributo') return 'C'
    if (c?.condicionIva === 'Responsable Inscripto') return 'A'
    if (c?.condicionIva === 'Cliente del Exterior') return 'E'
    return c ? 'B' : ''
  }
  const guardar = () => {
    if (!f.validar({ clienteId: 'Seleccione un cliente.', letra: 'Seleccione la letra.', puntoVenta: 'Indique el punto de venta (4 o 5 dígitos).', numero: 'Indique el número de comprobante.', fechaEmision: 'Indique la fecha de emisión.', importeNeto: 'Indique el importe neto.' })) return
    if (!/^\d{1,5}$/.test(String(f.v.puntoVenta).trim()) || Number(f.v.puntoVenta) < 1) return f.setErrs({ puntoVenta: 'Solo números, de 1 a 5 dígitos (mayor que 0).' })
    if (!/^\d{1,8}$/.test(String(f.v.numero).trim()) || Number(f.v.numero) < 1) return f.setErrs({ numero: 'Solo números, hasta 8 dígitos (mayor que 0).' })
    if (!(Number(f.v.importeNeto) > 0)) return f.setErrs({ importeNeto: 'El importe tiene que ser mayor que 0 (las notas de crédito se restan solas).' })
    const dup = data.comprobantes.find((c) => c.id !== id && c.tipo === f.v.tipo && c.letra === f.v.letra && Number(c.puntoVenta) === Number(f.v.puntoVenta) && Number(c.numero) === Number(f.v.numero))
    if (dup) return f.setErrs({ numero: 'Ya existe un comprobante con ese tipo, letra, punto de venta y número.' })
    const v = { ...f.v, importeNeto: neto, alicuotaIva: Number(f.v.alicuotaIva), importeIva: iva, importeTotal: neto + iva }
    if (actual) { update('comprobantes', id, v, 'Edición de comprobante de venta'); toast('Comprobante actualizado.') }
    else { add('comprobantes', v, 'Registro de comprobante de venta'); toast('Comprobante registrado.') }
    nav('/facturacion')
  }
  return (
    <>
      <PageHead crumbs={[{ label: 'Inicio', to: '/' }, { label: 'Facturación', to: '/facturacion' }, { label: actual ? 'Editar' : 'Nuevo' }]} title={actual ? `Editar ${nroComp(actual)}` : 'Nuevo comprobante'}
        desc="Cargá los datos del comprobante que ya emitiste por fuera del sistema. Sieler · Gestión no pide CAE ni se conecta con ARCA: solo guarda el registro." />
      <Card pad>
        <div className="grid g3">
          <Field label="Cliente" req err={f.errs.clienteId} className="span-all"><Select placeholder="Seleccionar…" value={f.v.clienteId} onChange={(e) => f.setV({ ...f.v, clienteId: e.target.value, letra: f.v.letra || sugerirLetra(e.target.value) })} options={data.clientes.map((c) => ({ value: c.id, label: `${c.nombre}${c.cuit ? ' · ' + c.cuit : ''}` }))} />{cli?.condicionIva && <span className="hint">{cli.condicionIva}</span>}</Field>
          <Field label="Tipo de comprobante" req><Select value={f.v.tipo} onChange={f.set('tipo')} options={TIPOS_COMPROBANTE} /></Field>
          <Field label="Letra" req err={f.errs.letra} hint="A: a Resp. Inscripto · B: a Consumidor Final/Monotributo · C: si Sieler es monotributista · E: exportación."><Select placeholder="Seleccionar…" value={f.v.letra} onChange={f.set('letra')} options={LETRAS} /></Field>
          <Field label="Condición de venta"><Select value={f.v.condicionVenta} onChange={f.set('condicionVenta')} options={CONDICIONES_VENTA} /></Field>
          <Field label="Punto de venta" req err={f.errs.puntoVenta} hint="Tal como figura en el comprobante (ej.: 0004)."><Input inputMode="numeric" value={f.v.puntoVenta} onChange={f.set('puntoVenta')} /></Field>
          <Field label="Número" req err={f.errs.numero}><Input inputMode="numeric" value={f.v.numero} onChange={f.set('numero')} /></Field>
          <Field label="Fecha de emisión" req><Input type="date" value={f.v.fechaEmision} onChange={f.set('fechaEmision')} /></Field>
          <Field label="Proyecto" hint="Opcional."><Select placeholder="Sin vincular" value={f.v.proyectoId} onChange={f.set('proyectoId')} options={data.proyectos.filter((p) => !f.v.clienteId || p.clienteId === f.v.clienteId).map((p) => ({ value: p.id, label: `${p.codigo} · ${p.nombre}` }))} /></Field>
          <Field label="Servicio" hint="Opcional."><Select placeholder="Sin vincular" value={f.v.servicioId} onChange={f.set('servicioId')} options={data.servicios.filter((s) => !f.v.clienteId || s.clienteId === f.v.clienteId).map((s) => ({ value: s.id, label: `${s.codigo} · ${s.tipo}` }))} /></Field>
          <Field label="Estado"><Select value={f.v.estado} onChange={f.set('estado')} options={ESTADOS_COMPROBANTE} /></Field>
          <Field label="Concepto" className="span-all"><Input value={f.v.concepto} onChange={f.set('concepto')} placeholder="Descripción general de lo facturado" /></Field>
          <Field label="Importe neto" req err={f.errs.importeNeto}><Input type="number" inputMode="decimal" value={f.v.importeNeto} onChange={f.set('importeNeto')} /></Field>
          <Field label="Alícuota IVA"><Select value={f.v.alicuotaIva} onChange={f.set('alicuotaIva')} options={ALICUOTAS.map((a) => ({ value: a.v, label: a.l }))} /></Field>
          <Field label="Total (calculado)"><Input readOnly value={`${fmtMoney(neto + iva, empresa.moneda)}  (IVA ${fmtMoney(iva, empresa.moneda)})`} /></Field>
          <Field label="CAE" hint="Opcional. El CAE que dio ARCA."><Input inputMode="numeric" value={f.v.cae} onChange={f.set('cae')} /></Field>
          <Field label="Vencimiento del CAE"><Input type="date" value={f.v.fechaVencimientoCae} onChange={f.set('fechaVencimientoCae')} /></Field>
          <div />
          <Field label="Observaciones" className="span-all"><Textarea value={f.v.observaciones} onChange={f.set('observaciones')} /></Field>
        </div>
        <div className="row" style={{ marginTop: 18 }}><Btn variant="primary" onClick={guardar}>Guardar</Btn><Btn onClick={() => nav(-1)}>Cancelar</Btn>{actual && <Btn icon={FileText} onClick={() => pdfComprobante(actual, data, empresa)}>PDF</Btn>}</div>
      </Card>
    </>
  )
}

// =============== CONTRATOS Y DOCUMENTOS ===============
const PLANTILLAS = {
  'Contrato de servicio': ({ empresa, cliente, d }) => `Entre ${empresa.razonSocial} (CUIT ${empresa.cuit}), con domicilio en ${empresa.direccion}, en adelante "EL PRESTADOR", y ${cliente?.nombre || '[CLIENTE]'}${cliente?.cuit ? ` (CUIT ${cliente.cuit})` : ''}, en adelante "EL CLIENTE", se acuerda:

1. OBJETO. EL PRESTADOR realizará los siguientes trabajos: ${d.alcance || '[alcance]'}.
2. MONTO. El precio total es de ${d.monto ? fmtMoney(d.monto, empresa.moneda) : '[monto]'}${d.condicionesPago ? `, pagadero de la siguiente forma: ${d.condicionesPago}` : ''}.
3. PLAZO. Los trabajos se iniciarán el ${fmtDate(d.vigenciaDesde)} y se estiman finalizados el ${fmtDate(d.vigenciaHasta)}.
4. MATERIALES. Salvo indicación en contrario, los materiales son provistos por EL PRESTADOR.
5. GARANTÍA. EL PRESTADOR garantiza los trabajos realizados por el término de 6 (seis) meses desde su finalización, por defectos de mano de obra.
6. SEGURIDAD. EL PRESTADOR cumplirá con la normativa de higiene y seguridad aplicable. EL CLIENTE facilitará el acceso al lugar de trabajo.
7. JURISDICCIÓN. Para cualquier controversia las partes se someten a los tribunales ordinarios de la ciudad de Rosario.`,
  'Acta de entrega de herramienta': ({ empresa, empleado, herramienta }) => `En la fecha, ${empresa.razonSocial} hace entrega a ${empleado?.nombre || '[EMPLEADO]'} de la siguiente herramienta: ${herramienta ? `${herramienta.nombre} (${herramienta.codigoPatrimonial}${herramienta.numeroSerie ? ', N° de serie ' + herramienta.numeroSerie : ''})` : '[HERRAMIENTA]'}.

El empleado se compromete a: 1. Utilizarla exclusivamente para tareas de la empresa. 2. Conservarla en buen estado y comunicar cualquier falla o pérdida. 3. Devolverla cuando le sea requerida o al finalizar la relación laboral.`,
  'Acuerdo de confidencialidad': ({ empresa, empleado }) => `${empleado?.nombre || '[EMPLEADO]'} se compromete a mantener en reserva toda la información de ${empresa.razonSocial} y de sus clientes a la que acceda con motivo de su trabajo (datos de clientes, precios, planos, contraseñas de equipos, procedimientos), a no divulgarla a terceros y a utilizarla solo para el cumplimiento de sus tareas. Esta obligación continúa vigente luego de finalizada la relación laboral.`,
  'Alta de personal': ({ empresa, empleado }) => `Se deja constancia del alta de ${empleado?.nombre || '[EMPLEADO]'} en ${empresa.razonSocial}, con el rol de ${empleado?.rol || '[ROL]'}. En este acto se le informan: 1. Las normas de seguridad e higiene. 2. El equipo de trabajo al que se incorpora. 3. Las obligaciones de confidencialidad y buen uso de las herramientas y materiales de la empresa.

Este documento forma parte del legajo del empleado.`,
  'Acta de conformidad de servicio': ({ empresa, cliente, servicio }) => `${cliente?.nombre || '[CLIENTE]'} deja constancia de que ${empresa.razonSocial} realizó el servicio ${servicio ? `${servicio.codigo} — ${servicio.tipo}` : '[SERVICIO]'}${servicio?.direccion ? ` en ${servicio.direccion}` : ''}${servicio?.fecha ? ` el ${fmtDate(servicio.fecha)}` : ''}.

Trabajo realizado: ${servicio?.trabajoRealizado || '[detalle]'}

Mediante la firma de este acta el cliente expresa su conformidad con el trabajo, salvo las observaciones que se indiquen.`,
}

export function Contratos() {
  const { data } = useApp()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [tipo, setTipo] = useState('')
  const [est, setEst] = useState('')
  const h = hoy()
  const rows = data.documentos.map((d) => (REGLAS.documentosVencenSolos && d.estado !== 'Firmado' && d.estado !== 'Cancelado' && d.vigenciaHasta && d.vigenciaHasta < h ? { ...d, estado: 'Vencido' } : d))
    .filter((d) => (!tipo || d.tipo === tipo) && (!est || d.estado === est) && matches(q, d.titulo, d.codigo, nombre(data.clientes, d.clienteId), nombre(data.usuarios, d.usuarioId)))
  return (
    <>
      <PageHead crumbs={[{ label: 'Inicio', to: '/' }, { label: 'Contratos y documentos' }]} title="Contratos y documentos" desc="Contratos con clientes, documentos de personal y actas de conformidad, con firma digital de cada parte.">
        <Btn variant="primary" icon={Plus} to="/contratos/nuevo">Nuevo documento</Btn>
      </PageHead>
      <Card>
        <div className="toolbar">
          <Field label="Buscar" className="grow"><Input type="search" value={q} onChange={(e) => setQ(e.target.value)} /></Field>
          <Field label="Tipo"><Select placeholder="Todos" value={tipo} onChange={(e) => setTipo(e.target.value)} options={Object.keys(TIPOS_DOCUMENTO)} /></Field>
          <Field label="Estado"><Select placeholder="Todos" value={est} onChange={(e) => setEst(e.target.value)} options={ESTADOS_DOCUMENTO} /></Field>
        </div>
        <DataTable rows={rows} exportTitle="Contratos y documentos" onRow={(r) => nav(`/contratos/${r.id}`)} initialSort={{ key: 'codigo', dir: 'desc' }} empty="No hay documentos." columns={[
          { key: 'codigo', label: 'Código' },
          { key: 'titulo', label: 'Documento', primary: true },
          { key: 'tipo', label: 'Tipo', value: (r) => r.subTipo || r.tipo },
          { key: 'parte', label: 'Cliente / empleado', value: (r) => r.clienteId ? nombre(data.clientes, r.clienteId) : nombre(data.usuarios, r.usuarioId) },
          { key: 'firmas', label: 'Firmas', value: (r) => `${(r.partes || []).filter((p) => p.firma).length}/${(r.partes || []).length}` },
          { key: 'estado', label: 'Estado', render: (r) => <Badge>{r.estado}</Badge>, value: (r) => r.estado },
        ]} />
      </Card>
    </>
  )
}

export function ContratoForm() {
  const { id } = useParams()
  const { data, add, update, empresa } = useApp()
  const nav = useNavigate()
  const toast = useToast()
  const actual = data.documentos.find((d) => d.id === id)
  const [tipo, setTipo] = useState(actual?.tipo || '')
  const f = useForm(actual || { titulo: '', clienteId: '', proyectoId: '', servicioId: '', usuarioId: '', subTipo: '', herramientaId: '', alcance: '', monto: '', condicionesPago: '', vigenciaDesde: hoy(), vigenciaHasta: '', cuerpo: '' })
  const ctx = () => ({ empresa, d: f.v, cliente: data.clientes.find((c) => c.id === f.v.clienteId), empleado: data.usuarios.find((u) => u.id === f.v.usuarioId), herramienta: data.herramientas.find((h) => h.id === f.v.herramientaId), servicio: data.servicios.find((s) => s.id === f.v.servicioId) })
  const generar = () => {
    const key = tipo === 'Documento de personal' ? f.v.subTipo : tipo
    if (PLANTILLAS[key]) f.setV({ ...f.v, cuerpo: PLANTILLAS[key](ctx()) })
  }
  if (!tipo) return (
    <>
      <PageHead crumbs={[{ label: 'Inicio', to: '/' }, { label: 'Contratos y documentos', to: '/contratos' }, { label: 'Nuevo' }]} title="Nuevo documento" desc="Elegí el tipo de documento." />
      <div className="grid g3">
        {Object.entries(TIPOS_DOCUMENTO).map(([k, v]) => (
          <Card pad key={k} className="stack" style={{ gap: 10 }}>
            <b>{k}</b><span className="muted">{v.desc}</span>
            <div style={{ marginTop: 'auto' }}><Btn variant="primary" onClick={() => { setTipo(k); f.setV({ ...f.v, titulo: k }) }}>Elegir este tipo</Btn></div>
          </Card>
        ))}
      </div>
    </>
  )
  const guardar = (enviar) => {
    const reglas = { titulo: 'El título del documento es obligatorio.', cuerpo: 'Generá o escribí el texto del documento.' }
    if (tipo === 'Contrato de servicio') Object.assign(reglas, { clienteId: 'Seleccione un cliente.', alcance: 'Describa el alcance del trabajo.' })
    if (tipo === 'Documento de personal') Object.assign(reglas, { usuarioId: 'Seleccione un técnico o empleado.', subTipo: 'Seleccione el sub-tipo de documento.' })
    if (tipo === 'Acta de conformidad de servicio') Object.assign(reglas, { clienteId: 'Seleccione un cliente.', servicioId: 'Seleccione el servicio.' })
    if (!f.validar(reglas)) return
    if (f.v.monto !== '' && f.v.monto != null && !(Number(f.v.monto) >= 0)) return f.setErrs({ monto: 'El monto no puede ser negativo.' })
    if (f.v.vigenciaDesde && f.v.vigenciaHasta && f.v.vigenciaHasta < f.v.vigenciaDesde) return f.setErrs({ vigenciaHasta: 'No puede ser anterior a «Vigencia desde».' })
    const partes = actual?.partes || TIPOS_DOCUMENTO[tipo].partes.map((rol) => ({ rol, firma: null }))
    const v = { ...f.v, tipo, partes, monto: f.v.monto ? Number(f.v.monto) : '' }
    if (actual) { update('documentos', id, v, 'Edición de documento'); nav(`/contratos/${id}`) }
    else {
      const r = add('documentos', { ...v, codigo: nextCode(data.documentos, 'DOC-'), estado: enviar ? 'Pendiente de firma' : 'Borrador' }, 'Creación de documento')
      toast('Documento creado.'); nav(`/contratos/${r.id}`)
    }
  }
  return (
    <>
      <PageHead crumbs={[{ label: 'Inicio', to: '/' }, { label: 'Contratos y documentos', to: '/contratos' }, { label: actual ? 'Editar' : 'Nuevo' }]} title={actual ? `Editar ${actual.codigo}` : `Nuevo: ${tipo}`} desc={TIPOS_DOCUMENTO[tipo].desc} />
      <Card pad>
        <div className="grid g2">
          <Field label="Título del documento" req err={f.errs.titulo} className="span2"><Input value={f.v.titulo} onChange={f.set('titulo')} /></Field>
          {tipo !== 'Documento de personal' && <Field label="Cliente" req err={f.errs.clienteId}><Select placeholder="Seleccionar…" value={f.v.clienteId} onChange={f.set('clienteId')} options={data.clientes.map((c) => ({ value: c.id, label: c.nombre }))} /></Field>}
          {tipo === 'Contrato de servicio' && <Field label="Proyecto"><Select placeholder="Sin vincular" value={f.v.proyectoId} onChange={f.set('proyectoId')} options={data.proyectos.filter((p) => !f.v.clienteId || p.clienteId === f.v.clienteId).map((p) => ({ value: p.id, label: `${p.codigo} · ${p.nombre}` }))} /></Field>}
          {tipo === 'Acta de conformidad de servicio' && <Field label="Servicio" req err={f.errs.servicioId}><Select placeholder="Seleccionar…" value={f.v.servicioId} onChange={(e) => { const s = data.servicios.find((x) => x.id === e.target.value); f.setV({ ...f.v, servicioId: e.target.value, proyectoId: s?.proyectoId || '' }) }} options={data.servicios.filter((s) => !f.v.clienteId || s.clienteId === f.v.clienteId).map((s) => ({ value: s.id, label: `${s.codigo} · ${s.tipo}` }))} /></Field>}
          {tipo === 'Documento de personal' && <>
            <Field label="Técnico / empleado" req err={f.errs.usuarioId}><Select placeholder="Seleccionar…" value={f.v.usuarioId} onChange={f.set('usuarioId')} options={data.usuarios.map((u) => ({ value: u.id, label: u.nombre }))} /></Field>
            <Field label="Sub-tipo de documento" req err={f.errs.subTipo}><Select placeholder="Seleccionar…" value={f.v.subTipo} onChange={(e) => f.setV({ ...f.v, subTipo: e.target.value, titulo: e.target.value })} options={SUBTIPOS_PERSONAL} /></Field>
            {f.v.subTipo === 'Acta de entrega de herramienta' && <Field label="Herramienta"><Select placeholder="Seleccionar…" value={f.v.herramientaId} onChange={f.set('herramientaId')} options={data.herramientas.map((h) => ({ value: h.id, label: `${h.codigoPatrimonial} · ${h.nombre}` }))} /></Field>}
          </>}
          {tipo === 'Contrato de servicio' && <>
            <Field label="Alcance del trabajo" req err={f.errs.alcance} className="span2"><Textarea value={f.v.alcance} onChange={f.set('alcance')} /></Field>
            <Field label={`Monto (${empresa.moneda})`} err={f.errs.monto}><Input type="number" min="0" inputMode="decimal" value={f.v.monto} onChange={f.set('monto')} /></Field>
            <Field label="Condiciones de pago"><Input value={f.v.condicionesPago} onChange={f.set('condicionesPago')} placeholder="Ej.: 50% anticipo, 50% al finalizar" /></Field>
            <Field label="Vigencia desde"><Input type="date" value={f.v.vigenciaDesde} onChange={f.set('vigenciaDesde')} /></Field>
            <Field label="Vigencia hasta" err={f.errs.vigenciaHasta}><Input type="date" value={f.v.vigenciaHasta} onChange={f.set('vigenciaHasta')} /></Field>
          </>}
          <Field label="Texto del documento" req err={f.errs.cuerpo} className="span2" hint="Generalo desde la plantilla y ajustalo a mano si hace falta.">
            <div className="row" style={{ marginBottom: 6 }}><Btn size="sm" icon={Copy} onClick={generar}>Generar desde plantilla</Btn></div>
            <Textarea value={f.v.cuerpo} onChange={f.set('cuerpo')} style={{ minHeight: 260 }} />
          </Field>
        </div>
        <div className="row" style={{ marginTop: 18 }}>
          {actual ? <Btn variant="primary" onClick={() => guardar(false)}>Guardar</Btn> : <>
            <Btn variant="primary" icon={Send} onClick={() => guardar(true)}>Guardar y pasar a firma</Btn>
            <Btn onClick={() => guardar(false)}>Guardar borrador</Btn></>}
          <Btn variant="ghost" onClick={() => (actual ? nav(-1) : setTipo(''))}>Cancelar</Btn>
        </div>
      </Card>
    </>
  )
}

export function ContratoDetalle() {
  const { id } = useParams()
  const { data, update, empresa } = useApp()
  const [firmando, setFirmando] = useState(null)
  const [cancelar, setCancelar] = useState(false)
  const d = data.documentos.find((x) => x.id === id)
  if (!d) return <Empty>No se encontró el documento indicado.</Empty>
  const cliente = data.clientes.find((c) => c.id === d.clienteId)
  const empleado = data.usuarios.find((u) => u.id === d.usuarioId)
  const editable = ['Borrador', 'Pendiente de firma'].includes(d.estado) && !(d.partes || []).some((p) => p.firma)
  const firmar = (i, firma) => {
    const partes = d.partes.map((p, j) => (j === i ? { ...p, firma } : p))
    const todas = partes.every((p) => p.firma)
    update('documentos', id, { partes, estado: todas ? 'Firmado' : 'Pendiente de firma', fechaFirmado: todas ? hoy() : null }, `Firma de documento (${d.partes[i].rol})`)
    setFirmando(null)
  }
  const pdf = async () => {
    const p = await nuevoPDF(empresa, d.titulo, `${d.codigo} · ${d.subTipo || d.tipo} · ${d.estado}`)
    p.texto(d.cuerpo)
    p.y += 6
    p.titulo('Firmas')
    let x = 14
    for (const parte of d.partes || []) {
      p.salto(45)
      if (parte.firma) { try { p.doc.addImage(parte.firma.dataUrl, 'PNG', x, p.y, 60, 25) } catch {} }
      p.doc.setDrawColor(150); p.doc.line(x, p.y + 27, x + 70, p.y + 27)
      p.doc.setFontSize(8.5); p.doc.setTextColor(40)
      p.doc.text(parte.firma ? `${parte.firma.nombre}${parte.firma.dni ? ' · DNI ' + parte.firma.dni : ''}` : '(sin firmar)', x, p.y + 31)
      p.doc.setTextColor(110); p.doc.text(`${parte.rol}${parte.firma ? ' · ' + fmtDateTime(parte.firma.fecha) : ''}`, x, p.y + 35)
      if (parte.firma?.lugar) p.doc.text(`Lugar: ${parte.firma.lugar}`, x, p.y + 39)
      x += 92
      if (x > 120) { x = 14; p.y += 46 }
    }
    p.guardar(`${d.codigo}-${d.titulo}`)
  }
  return (
    <>
      <PageHead crumbs={[{ label: 'Inicio', to: '/' }, { label: 'Contratos y documentos', to: '/contratos' }, { label: d.codigo }]} title={d.titulo} desc={`${d.codigo} · ${d.subTipo || d.tipo} · ${cliente?.nombre || empleado?.nombre || ''}`}>
        <Btn icon={FileText} onClick={pdf}>PDF</Btn>
        {editable && <Btn icon={Pencil} to={`/contratos/${id}/editar`}>Editar</Btn>}
        {d.estado === 'Borrador' && <Btn variant="primary" icon={Send} onClick={() => update('documentos', id, { estado: 'Pendiente de firma' }, 'Documento enviado a firma')}>Pasar a firma</Btn>}
        {!['Firmado', 'Cancelado'].includes(d.estado) && <Btn variant="danger" icon={Ban} onClick={() => setCancelar(true)}>Cancelar</Btn>}
      </PageHead>
      <div className="stack">
        <Card pad>
          <div className="dl" style={{ marginBottom: 14 }}>
            <div><span>Estado</span><b><Badge>{d.estado}</Badge></b></div>
            {d.monto && <div><span>Monto</span><b>{fmtMoney(d.monto, empresa.moneda)}</b></div>}
            {d.vigenciaHasta && <div><span>Vigencia</span><b>{fmtDate(d.vigenciaDesde)} – {fmtDate(d.vigenciaHasta)}</b></div>}
            {d.proyectoId && <div><span>Proyecto</span><b>{nombre(data.proyectos, d.proyectoId)}</b></div>}
            {d.cotizacionId && <div><span>Cotización</span><b><a href={`#/cotizaciones/${d.cotizacionId}`}>{nombre(data.cotizaciones, d.cotizacionId, 'codigo')}</a></b></div>}
            {d.motivoCancelacion && <div><span>Motivo de cancelación</span><b>{d.motivoCancelacion}</b></div>}
          </div>
          <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.6, background: 'var(--surface-2)', padding: 16, borderRadius: 10 }}>{d.cuerpo}</div>
        </Card>
        <Card>
          <CardHead title="Firmas" sub="Cada parte firma desde el celular o la computadora." />
          <div className="grid g2 card-pad">
            {(d.partes || []).map((p, i) => (
              <Card pad key={i} style={{ boxShadow: 'none' }}>
                <div className="row"><b className="grow">{p.rol}</b>{p.firma ? <Badge tone="good">Firmado</Badge> : <Badge tone="warning">Pendiente</Badge>}</div>
                {p.firma ? (
                  <div style={{ marginTop: 10 }}>
                    <img src={p.firma.dataUrl} alt="" style={{ background: '#fff', borderRadius: 8, border: '1px solid var(--border)', width: '100%', maxWidth: 280 }} />
                    <div className="small">{p.firma.nombre}{p.firma.dni ? ` · DNI ${p.firma.dni}` : ''}</div>
                    <div className="small muted">{fmtDateTime(p.firma.fecha)}{p.firma.lugar ? ` · ${p.firma.lugar}` : ''}</div>
                  </div>
                ) : d.estado === 'Pendiente de firma' && <div style={{ marginTop: 10 }}><Btn size="sm" variant="primary" icon={PenLine} onClick={() => setFirmando(i)}>Firmar ahora</Btn></div>}
              </Card>
            ))}
          </div>
        </Card>
      </div>
      {firmando !== null && <FirmaParte rol={d.partes[firmando].rol} sugerido={d.partes[firmando].rol === 'Cliente' ? cliente?.contacto || cliente?.nombre : d.partes[firmando].rol.startsWith('Empleado') ? empleado?.nombre : ''} onClose={() => setFirmando(null)} onOk={(f) => firmar(firmando, f)} />}
      {cancelar && <Confirm danger title="Cancelar documento" okLabel="Cancelar documento" text={d.titulo} pedirMotivo="Motivo de la cancelación" onCancel={() => setCancelar(false)}
        onOk={(m) => { update('documentos', id, { estado: 'Cancelado', motivoCancelacion: m }, 'Cancelación de documento', m); setCancelar(false) }} />}
    </>
  )
}

function FirmaParte({ rol, sugerido, onClose, onOk }) {
  const [lugar, setLugar] = useState('Rosario, Santa Fe')
  return <FirmaModal titulo={`Firma: ${rol}`} cliente={{ contacto: sugerido || '' }} conConformidad={false} onClose={onClose} onOk={(f) => onOk({ ...f, lugar })} extra={<Field label="Lugar de la firma"><Input value={lugar} onChange={(e) => setLugar(e.target.value)} /></Field>} />
}
