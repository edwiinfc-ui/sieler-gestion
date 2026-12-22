// Recibos de sueldo: siempre quincenales (mitad del sueldo mensual cargado en Usuarios, menos
// descuentos manuales), con firma digital del empleado y de un representante de Sieler — mismo
// patrón que Contratos y documentos (ver Comercial.jsx: partes, firma, FirmaModal de Operacion.jsx).
import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Plus, FileText, Ban, PenLine } from 'lucide-react'
import { useApp } from '../lib/store'
import { puede } from '../lib/domain'
import { ESTADOS_RECIBO, MESES } from '../lib/catalogs'
import { fmtDate, fmtDateTime, fmtMoney, hoy, matches, nextCode } from '../lib/utils'
import { nuevoPDF } from '../lib/export'
import { Badge, Btn, Card, CardHead, Confirm, DataTable, Empty, Field, Input, PageHead, Select, useToast } from '../components/ui'
import { FirmaModal } from './Operacion'

const C0 = [{ label: 'Inicio', to: '/' }]
const diasEnMes = (anio, mes) => new Date(anio, mes, 0).getDate()
const periodoTexto = (r) => `${MESES[r.mes - 1]} ${r.anio} · ${r.quincena}.ª quincena`
const rangoFechas = (anio, mes, quincena) => (
  quincena === 1
    ? { fechaInicio: `${anio}-${String(mes).padStart(2, '0')}-01`, fechaFin: `${anio}-${String(mes).padStart(2, '0')}-15` }
    : { fechaInicio: `${anio}-${String(mes).padStart(2, '0')}-16`, fechaFin: `${anio}-${String(mes).padStart(2, '0')}-${String(diasEnMes(anio, mes)).padStart(2, '0')}` }
)

// =============== LISTADO (Administración) ===============
export function Recibos() {
  const { data, usuario, empresa } = useApp()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [est, setEst] = useState('')
  if (!puede(usuario, 'recibos')) return <Empty>No tenés permiso para emitir recibos de sueldo.</Empty>
  const nombreDe = (id) => data.usuarios.find((u) => u.id === id)?.nombre || '—'
  const rows = data.recibos.filter((r) => (!est || r.estado === est) && matches(q, nombreDe(r.usuarioId), r.codigo))
  return (
    <>
      <PageHead crumbs={[...C0, { label: 'Recibos de sueldo' }]} title="Recibos de sueldo"
        desc="Recibos quincenales: la mitad del sueldo mensual cargado en Usuarios, menos los descuentos que indiques. Los firman el empleado y un representante de Sieler.">
        <Btn variant="primary" icon={Plus} to="/recibos/nuevo">Nuevo recibo</Btn>
      </PageHead>
      <Card>
        <div className="toolbar">
          <Field label="Buscar" className="grow"><Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Empleado, código…" /></Field>
          <Field label="Estado"><Select placeholder="Todos" value={est} onChange={(e) => setEst(e.target.value)} options={ESTADOS_RECIBO} /></Field>
        </div>
        <DataTable rows={rows} exportTitle="Recibos de sueldo" onRow={(r) => nav(`/recibos/${r.id}`)} initialSort={{ key: 'codigo', dir: 'desc' }} empty="Todavía no hay recibos emitidos." columns={[
          { key: 'codigo', label: 'Código' },
          { key: 'persona', label: 'Empleado', primary: true, value: nombreDe },
          { key: 'periodo', label: 'Período', value: periodoTexto },
          { key: 'neto', label: 'Neto', right: true, value: (r) => Number(r.netoAPagar), render: (r) => fmtMoney(r.netoAPagar, empresa.moneda) },
          { key: 'estado', label: 'Estado', render: (r) => <Badge>{r.estado}</Badge>, value: (r) => r.estado },
        ]} />
      </Card>
    </>
  )
}

// =============== NUEVO RECIBO ===============
export function ReciboForm() {
  const { data, add, usuario } = useApp()
  const nav = useNavigate()
  const toast = useToast()
  const [params] = useSearchParams()
  const hoyD = hoy().split('-').map(Number)
  const [usuarioId, setUsuarioId] = useState(params.get('usuarioId') || '')
  const [anio, setAnio] = useState(String(hoyD[0]))
  const [mes, setMes] = useState(String(hoyD[1]))
  const [quincena, setQuincena] = useState(hoyD[2] <= 15 ? '1' : '2')
  const [descuentos, setDescuentos] = useState([])
  const [error, setError] = useState('')
  if (!puede(usuario, 'recibos')) return <Empty>No tenés permiso para emitir recibos de sueldo.</Empty>
  const emp = data.usuarios.find((u) => u.id === usuarioId)
  const salarioBase = emp?.salarioMensual ? Math.round((Number(emp.salarioMensual) / 2) * 100) / 100 : 0
  const totalDescuentos = descuentos.reduce((a, d) => a + (Number(d.monto) || 0), 0)
  const netoAPagar = Math.round((salarioBase - totalDescuentos) * 100) / 100
  const agregar = () => setDescuentos((d) => [...d, { concepto: '', monto: '' }])
  const quitar = (i) => setDescuentos((d) => d.filter((_, j) => j !== i))
  const cambiar = (i, k, v) => setDescuentos((d) => d.map((x, j) => (j === i ? { ...x, [k]: v } : x)))
  const guardar = () => {
    if (!usuarioId) return setError('Seleccioná un empleado.')
    if (!emp.salarioMensual) return setError(`${emp.nombre} todavía no tiene un sueldo mensual cargado. Cargalo en Usuarios.`)
    const dup = data.recibos.find((r) => r.usuarioId === usuarioId && r.anio === Number(anio) && r.mes === Number(mes) && r.quincena === Number(quincena) && r.estado !== 'Cancelado')
    if (dup) return setError('Ya existe un recibo vigente para ese empleado y período.')
    const { fechaInicio, fechaFin } = rangoFechas(Number(anio), Number(mes), Number(quincena))
    const v = {
      usuarioId, anio: Number(anio), mes: Number(mes), quincena: Number(quincena), fechaInicio, fechaFin, fechaEmision: hoy(),
      salarioBase, descuentos: descuentos.filter((d) => d.concepto.trim() && Number(d.monto) > 0), totalDescuentos, netoAPagar,
      estado: 'Pendiente de firma', partes: [{ rol: 'Empleado', firma: null }, { rol: 'Representante de Sieler', firma: null }],
      codigo: nextCode(data.recibos, 'REC-'),
    }
    const r = add('recibos', v, 'Emisión de recibo de sueldo')
    toast('Recibo emitido. Queda pendiente de firma.')
    nav(`/recibos/${r.id}`)
  }
  return (
    <>
      <PageHead crumbs={[...C0, { label: 'Recibos de sueldo', to: '/recibos' }, { label: 'Nuevo' }]} title="Emitir recibo de sueldo"
        desc="Los recibos son siempre quincenales: la mitad del sueldo mensual, menos los descuentos que cargues acá." />
      <Card pad style={{ maxWidth: 620 }}>
        <div className="stack">
          <Field label="Empleado" req err={error && !emp ? error : ''}>
            <Select placeholder="Seleccionar…" value={usuarioId} onChange={(e) => { setUsuarioId(e.target.value); setError('') }} options={data.usuarios.map((u) => ({ value: u.id, label: u.nombre }))} />
          </Field>
          {emp && !emp.salarioMensual && <div className="aviso-fichaje"><span>{emp.nombre} todavía no tiene un sueldo mensual cargado. Andá a Usuarios para cargarlo antes de emitir el recibo.</span></div>}
          <div className="grid g3">
            <Field label="Año"><Input type="number" value={anio} onChange={(e) => setAnio(e.target.value)} /></Field>
            <Field label="Mes"><Select value={mes} onChange={(e) => setMes(e.target.value)} options={MESES.map((m, i) => ({ value: i + 1, label: m }))} /></Field>
            <Field label="Quincena"><Select value={quincena} onChange={(e) => setQuincena(e.target.value)} options={[{ value: '1', label: '1.ª (días 1 al 15)' }, { value: '2', label: '2.ª (días 16 al fin de mes)' }]} /></Field>
          </div>
          <div>
            <div className="row" style={{ marginBottom: 6 }}><b className="grow small">Descuentos (opcional)</b><Btn size="sm" icon={Plus} onClick={agregar}>Agregar descuento</Btn></div>
            {descuentos.length === 0 && <p className="muted small">Sin descuentos cargados.</p>}
            <div className="stack" style={{ gap: 6 }}>
              {descuentos.map((d, i) => (
                <div className="row" key={i}>
                  <Input className="grow" placeholder="Concepto (ej.: adelanto)" value={d.concepto} onChange={(e) => cambiar(i, 'concepto', e.target.value)} />
                  <Input type="number" min="0" step="0.01" placeholder="Monto" style={{ width: 130 }} value={d.monto} onChange={(e) => cambiar(i, 'monto', e.target.value)} />
                  <Btn size="sm" variant="ghost" icon={Ban} onClick={() => quitar(i)} aria-label="Quitar" />
                </div>
              ))}
            </div>
          </div>
          <Card className="dl" pad style={{ background: 'var(--surface-2)' }}>
            <div><span>Sueldo quincenal (bruto)</span><b className="mono">{fmtMoney(salarioBase)}</b></div>
            <div><span>Total descuentos</span><b className="mono">{fmtMoney(totalDescuentos)}</b></div>
            <div><span>Neto a pagar</span><b className="mono">{fmtMoney(netoAPagar)}</b></div>
          </Card>
          {error && emp && <p className="err">{error}</p>}
          <div className="row"><Btn variant="primary" onClick={guardar}>Emitir recibo</Btn><Btn onClick={() => nav(-1)}>Cancelar</Btn></div>
        </div>
      </Card>
    </>
  )
}

// =============== DETALLE (abierto a todos: lo ve y firma el propio empleado) ===============
export function ReciboDetalle() {
  const { id } = useParams()
  const { data, update, empresa, usuario } = useApp()
  const toast = useToast()
  const [firmando, setFirmando] = useState(null)
  const [cancelar, setCancelar] = useState(false)
  const r = data.recibos.find((x) => x.id === id)
  if (!r) return <Empty>No se encontró el recibo indicado.</Empty>
  const emp = data.usuarios.find((u) => u.id === r.usuarioId)
  const firmar = (i, firma) => {
    const partes = r.partes.map((p, j) => (j === i ? { ...p, firma } : p))
    const todas = partes.every((p) => p.firma)
    update('recibos', id, { partes, estado: todas ? 'Firmado' : 'Pendiente de firma', fechaFirmado: todas ? hoy() : null }, `Firma de recibo de sueldo (${r.partes[i].rol})`)
    setFirmando(null)
    toast(todas ? 'Firma registrada. El recibo quedó firmado por ambas partes.' : 'Firma registrada correctamente.')
  }
  const pdf = async () => {
    const p = await nuevoPDF(empresa, `Recibo de sueldo — ${emp?.nombre || ''}`, `${r.codigo} · ${periodoTexto(r)} · Emitido el ${fmtDate(r.fechaEmision)}`)
    p.campos2([['Empleado', emp?.nombre], ['Período', `${fmtDate(r.fechaInicio)} al ${fmtDate(r.fechaFin)}`]])
    const filas = [['Sueldo quincenal (bruto)', '', fmtMoney(r.salarioBase, empresa.moneda)]]
    for (const d of r.descuentos || []) filas.push([d.concepto, '', `-${fmtMoney(d.monto, empresa.moneda)}`])
    p.tabla(['Concepto', '', 'Importe'], filas)
    p.campos2([['Neto a pagar', fmtMoney(r.netoAPagar, empresa.moneda)], ['Estado', r.estado]])
    p.y += 2
    p.titulo('Firmas')
    let x = 14
    for (const parte of r.partes || []) {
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
    p.guardar(`${r.codigo}-${emp?.nombre || ''}`)
  }
  return (
    <>
      <PageHead crumbs={[...C0, { label: 'Recibos de sueldo', to: '/recibos' }, { label: r.codigo }]} title={`Recibo de sueldo — ${emp?.nombre || '—'}`} desc={`${r.codigo} · ${periodoTexto(r)} · Emitido el ${fmtDate(r.fechaEmision)}`}>
        <Btn icon={FileText} onClick={pdf}>PDF</Btn>
        {puede(usuario, 'recibos') && !['Firmado', 'Cancelado'].includes(r.estado) && <Btn variant="danger" icon={Ban} onClick={() => setCancelar(true)}>Anular</Btn>}
      </PageHead>
      <div className="stack">
        <Card pad>
          <div className="dl" style={{ marginBottom: 14 }}>
            <div><span>Estado</span><b><Badge>{r.estado}</Badge></b></div>
            <div><span>Período</span><b>{fmtDate(r.fechaInicio)} – {fmtDate(r.fechaFin)}</b></div>
            {r.motivoCancelacion && <div><span>Motivo de anulación</span><b>{r.motivoCancelacion}</b></div>}
          </div>
          <table className="table" style={{ width: '100%' }}>
            <tbody>
              <tr><td>Sueldo quincenal (bruto)</td><td className="right mono">{fmtMoney(r.salarioBase, empresa.moneda)}</td></tr>
              {(r.descuentos || []).map((d, i) => <tr key={i}><td>{d.concepto}</td><td className="right mono" style={{ color: 'var(--critical)' }}>-{fmtMoney(d.monto, empresa.moneda)}</td></tr>)}
              <tr><td><b>Neto a pagar</b></td><td className="right mono"><b>{fmtMoney(r.netoAPagar, empresa.moneda)}</b></td></tr>
            </tbody>
          </table>
        </Card>
        <Card>
          <CardHead title="Firmas" sub="Cada parte firma desde el celular o la computadora." />
          <div className="grid g2 card-pad">
            {(r.partes || []).map((p, i) => (
              <Card pad key={i} style={{ boxShadow: 'none' }}>
                <div className="row"><b className="grow">{p.rol}</b>{p.firma ? <Badge tone="good">Firmado</Badge> : <Badge tone="warning">Pendiente</Badge>}</div>
                {p.firma ? (
                  <div style={{ marginTop: 10 }}>
                    <img src={p.firma.dataUrl} alt="" style={{ background: '#fff', borderRadius: 8, border: '1px solid var(--border)', width: '100%', maxWidth: 280 }} />
                    <div className="small">{p.firma.nombre}{p.firma.dni ? ` · DNI ${p.firma.dni}` : ''}</div>
                    <div className="small muted">{fmtDateTime(p.firma.fecha)}{p.firma.lugar ? ` · ${p.firma.lugar}` : ''}</div>
                  </div>
                ) : r.estado === 'Pendiente de firma' && <div style={{ marginTop: 10 }}><Btn size="sm" variant="primary" icon={PenLine} onClick={() => setFirmando(i)}>Firmar ahora</Btn></div>}
              </Card>
            ))}
          </div>
        </Card>
      </div>
      {firmando !== null && (
        <FirmaParteRecibo rol={r.partes[firmando].rol} sugerido={r.partes[firmando].rol === 'Empleado' ? emp?.nombre : ''}
          onClose={() => setFirmando(null)} onOk={(f) => firmar(firmando, f)} />
      )}
      {cancelar && <Confirm danger title="Anular recibo" okLabel="Anular recibo" text={`${r.codigo} · ${periodoTexto(r)}`} pedirMotivo="Motivo de la anulación" onCancel={() => setCancelar(false)}
        onOk={(m) => { update('recibos', id, { estado: 'Cancelado', motivoCancelacion: m }, 'Anulación de recibo de sueldo', m); setCancelar(false); toast('Recibo anulado.') }} />}
    </>
  )
}

// Igual al patrón de Contratos (Comercial.jsx → FirmaParte): agrega el lugar de la firma, que
// FirmaModal no conoce por sí solo.
function FirmaParteRecibo({ rol, sugerido, onClose, onOk }) {
  const [lugar, setLugar] = useState('Rosario, Santa Fe')
  return <FirmaModal titulo={`Firma: ${rol}`} cliente={{ contacto: sugerido || '' }} conConformidad={false} onClose={onClose} onOk={(f) => onOk({ ...f, lugar })}
    extra={<Field label="Lugar de la firma"><Input value={lugar} onChange={(e) => setLugar(e.target.value)} /></Field>} />
}
