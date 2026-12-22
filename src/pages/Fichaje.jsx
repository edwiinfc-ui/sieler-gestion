import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Clock, LogIn, LogOut, Coffee, Play, MapPin, Camera, Plus, Ban, AlertTriangle, Users, Check, X, FilePen, FileText } from 'lucide-react'
import { useApp } from '../lib/store'
import { REGLAS, MESES } from '../lib/catalogs'
import { puede } from '../lib/domain'
import {
  ACCIONES, TIPOS_MARCA, TONO_ESTADO, estadoActual, marcasDe, resumirJornada, jornadas, horaOficial, difiereReloj, fmtHora, fmtHoras, resumenTardanzas,
} from '../lib/fichaje'
import { ahoraISO, compressImage, fmtDate, fmtDateTime, fmtMoney, hoy } from '../lib/utils'
import { Badge, Btn, Card, CardHead, Confirm, DataTable, Empty, Field, Input, Kpi, Modal, PageHead, Select, StoredImg, Textarea, useToast } from '../components/ui'

const C0 = [{ label: 'Inicio', to: '/' }]
const ICONO = { Entrada: LogIn, 'Inicio de pausa': Coffee, 'Fin de pausa': Play, Salida: LogOut }
const ETIQUETA = { Entrada: 'Fichar entrada', 'Inicio de pausa': 'Empezar pausa', 'Fin de pausa': 'Volver de la pausa', Salida: 'Fichar salida' }
const TONO_MARCA = { Entrada: 'good', 'Inicio de pausa': 'warning', 'Fin de pausa': 'info', Salida: 'neutral' }
const mapa = (m) => `https://www.google.com/maps?q=${m.lat},${m.lng}`
const primerDiaMes = () => hoy().slice(0, 8) + '01'
const sumarDia = (f, n = 1) => { const d = new Date(f + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10) }

function useAhora(ms = 1000) {
  const [t, setT] = useState(() => new Date())
  useEffect(() => { const i = setInterval(() => setT(new Date()), ms); return () => clearInterval(i) }, [ms])
  return t
}

function ubicacion() {
  return new Promise((res) => {
    if (!navigator.geolocation) return res(null)
    navigator.geolocation.getCurrentPosition(
      (p) => res({ lat: Number(p.coords.latitude.toFixed(6)), lng: Number(p.coords.longitude.toFixed(6)), precision: Math.round(p.coords.accuracy) }),
      () => res(null),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    )
  })
}

// ---------- Lógica de fichar (la usan la pantalla Fichar y el panel principal) ----------
function useFichar() {
  const { data, usuario, add, subirArchivo } = useApp()
  const toast = useToast()
  const ahora = useAhora()
  const [ocupado, setOcupado] = useState('')
  const [pidiendoFoto, setPidiendoFoto] = useState(null)
  const e = estadoActual(data, usuario.id, ahora)
  const fechaVista = e.estado === 'Sin fichar' ? hoy() : e.fecha
  const marcas = marcasDe(data, usuario.id, fechaVista)
  const resumen = resumirJornada(marcas, { abierta: e.estado !== 'Sin fichar', ahora })
  const estado = e.estado === 'Sin fichar' && marcas.some((m) => m.tipo === 'Salida') ? 'Jornada terminada' : e.estado

  const registrar = async (tipo, { foto, observacion } = {}) => {
    setOcupado(tipo)
    try {
      const pos = await ubicacion()
      if (!pos && REGLAS.fichajeUbicacionObligatoria) {
        toast('Para fichar tenés que permitir la ubicación del celular. Activala y probá de nuevo.', 'error')
        return false
      }
      let fotoRef = ''
      if (foto) fotoRef = await subirArchivo(await compressImage(foto, 720, 0.7), 'fichajes')
      const actual = estadoActual(data, usuario.id)
      if (!ACCIONES[actual.estado].includes(tipo)) { toast('Ese fichaje ya no corresponde. Revisá tu estado.', 'error'); return false }
      add('fichajes', {
        usuarioId: usuario.id, tipo, fecha: tipo === 'Entrada' ? hoy() : actual.fecha, hora: ahoraISO(), origen: 'App',
        ...(pos || {}), ...(fotoRef ? { foto: fotoRef } : {}), ...(observacion ? { observacion } : {}),
      }, `Fichaje: ${tipo}`)
      toast(`${tipo} registrada a las ${fmtHora(new Date().toISOString())}${pos ? '' : ' (sin ubicación)'}.`)
      return true
    } catch (err) {
      toast('No se pudo fichar: ' + (err.message || err), 'error')
      return false
    } finally {
      setOcupado('')
    }
  }
  const fichar = (tipo, extra) => (REGLAS.fichajeFotoObligatoria ? setPidiendoFoto({ tipo, extra }) : registrar(tipo, extra))
  const modalFoto = pidiendoFoto && <FotoFichaje tipo={pidiendoFoto.tipo} ocupado={!!ocupado} onCancel={() => setPidiendoFoto(null)}
    onOk={async (foto) => { if (await registrar(pidiendoFoto.tipo, { ...pidiendoFoto.extra, foto })) setPidiendoFoto(null) }} />
  return { ahora, e, estado, marcas, resumen, fichar, ocupado, modalFoto, acciones: ACCIONES[e.estado] }
}

function FotoFichaje({ tipo, onOk, onCancel, ocupado }) {
  const [foto, setFoto] = useState(null)
  const url = useMemo(() => (foto ? URL.createObjectURL(foto) : ''), [foto])
  return (
    <Modal title={`${tipo}: foto`} onClose={onCancel} footer={<>
      <Btn onClick={onCancel}>Volver</Btn>
      <Btn variant="primary" disabled={!foto || ocupado} onClick={() => onOk(foto)}>{ocupado ? 'Registrando…' : `Confirmar ${tipo.toLowerCase()}`}</Btn>
    </>}>
      <p style={{ marginTop: 0 }}>Para fichar hace falta una foto tuya en el lugar de trabajo.</p>
      {url ? <img src={url} alt="" style={{ width: '100%', maxHeight: 320, objectFit: 'contain', borderRadius: 8, border: '1px solid var(--border)' }} /> : null}
      <label className="btn" style={{ marginTop: 10 }}><Camera />{foto ? 'Sacar otra' : 'Sacar foto'}
        <input type="file" accept="image/*" capture="user" hidden onChange={(ev) => { const f = ev.target.files[0]; ev.target.value = ''; if (f) setFoto(f) }} />
      </label>
    </Modal>
  )
}

function BotonesFichar({ f, observacion, grande }) {
  return (
    <div className="fichar-acciones">
      {f.acciones.map((t, i) => {
        const I = ICONO[t]
        return <Btn key={t} variant={i === 0 ? 'primary' : ''} size={grande ? 'lg' : ''} icon={I} disabled={!!f.ocupado} onClick={() => f.fichar(t, { observacion })}>{f.ocupado === t ? 'Registrando…' : ETIQUETA[t]}</Btn>
      })}
    </div>
  )
}

// Tarjeta compacta para el panel principal
export function FichajeRapido() {
  const f = useFichar()
  return (
    <Card className="fichaje-rapido">
      <div className="card-pad row" style={{ gap: 14 }}>
        <Clock className="fr-icono" />
        <div className="grow">
          <div className="row" style={{ gap: 8 }}><b>Fichaje</b><Badge tone={TONO_ESTADO[f.estado]}>{f.estado}</Badge></div>
          <div className="muted small">
            {f.resumen.entrada ? <>Entrada {fmtHora(f.resumen.entrada)} · trabajado {fmtHoras(f.resumen.trabajado)}</> : 'Todavía no fichaste hoy.'}
          </div>
        </div>
        <BotonesFichar f={f} />
        <Btn size="sm" variant="ghost" to="/fichaje">Mis fichajes</Btn>
      </div>
      {f.modalFoto}
    </Card>
  )
}

// ---------- Pantalla Fichar ----------
export function Fichar() {
  const { data, usuario } = useApp()
  const f = useFichar()
  const [obs, setObs] = useState('')
  const [pedir, setPedir] = useState(null)
  const misPedidos = data.solicitudes_fichaje.filter((x) => x.usuarioId === usuario.id)
  const jor = useMemo(() => jornadas(data, { usuarioId: usuario.id, desde: sumarDia(hoy(), -45) }), [data, usuario.id])
  const misRecibos = useMemo(() => data.recibos.filter((r) => r.usuarioId === usuario.id)
    .sort((a, b) => (b.anio - a.anio) || (b.mes - a.mes) || (b.quincena - a.quincena)), [data, usuario.id])
  const tardanzas = useMemo(() => resumenTardanzas(data, usuario.id, REGLAS.toleranciaPeriodo), [data, usuario.id])
  return (
    <>
      <PageHead crumbs={[...C0, { label: 'Fichar' }]} title="Fichar" desc="Registrá tu entrada, pausas y salida. Se guarda la hora del servidor y, si lo permitís, la ubicación." />
      <div className="stack">
        <Card className="fichaje-reloj">
          <div className="card-pad stack" style={{ alignItems: 'center', textAlign: 'center', gap: 10 }}>
            <div className="muted">{((s) => s[0].toUpperCase() + s.slice(1))(f.ahora.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' }))}</div>
            <div className="reloj mono">{f.ahora.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}</div>
            <Badge tone={TONO_ESTADO[f.estado]}>{f.estado}</Badge>
            <div className="fichaje-cifras">
              <div><small>Entrada</small><b className="mono">{fmtHora(f.resumen.entrada)}</b></div>
              <div><small>Trabajado</small><b className="mono">{fmtHoras(f.resumen.trabajado)}</b></div>
              <div><small>Pausa</small><b className="mono">{fmtHoras(f.resumen.pausa)}</b></div>
            </div>
            {f.e.olvido && <div className="aviso-fichaje"><AlertTriangle size={16} /><span>No fichaste la salida del {fmtDate(f.e.olvido)}. <a href="#" onClick={(e) => { e.preventDefault(); setPedir({ fecha: f.e.olvido, accion: 'agregar', tipo: 'Salida' }) }}>Pedí la corrección</a>.</span></div>}
            {f.acciones.includes('Entrada') || f.acciones.includes('Salida') ? (
              <Field label="Observación (opcional)" className="fichaje-obs"><Input value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Ej.: entro directo a la obra de Fisherton" /></Field>
            ) : null}
            <BotonesFichar f={f} observacion={obs.trim()} grande />
            <div className="muted small">
              {REGLAS.fichajeUbicacionObligatoria ? 'La ubicación es obligatoria. ' : ''}{REGLAS.fichajeFotoObligatoria ? 'Se pide una foto al fichar.' : ''}
            </div>
          </div>
        </Card>

        <Card>
          <CardHead title="Marcas de la jornada" sub={f.marcas.length ? fmtDate(f.marcas[0].fecha) : 'Todavía no hay marcas.'}>
            <Btn size="sm" icon={FilePen} onClick={() => setPedir({})}>Pedir corrección</Btn>
          </CardHead>
          {f.marcas.length === 0 ? <Empty icon={Clock}>Cuando fiches, tus marcas aparecen acá.</Empty> : <ListaMarcas marcas={f.marcas} />}
        </Card>

        <Card>
          <CardHead title="Mis jornadas" sub="Últimos 45 días." />
          <TablaJornadas rows={jor} exportTitle={`Fichajes de ${usuario.nombre}`} sinPersona />
        </Card>

        {tardanzas && (
          <Card>
            <CardHead title="Puntualidad del período" sub={`${fmtDate(tardanzas.desde)} al ${fmtDate(tardanzas.hasta)} (${tardanzas.periodo.toLowerCase()})`} />
            <div className="card-pad row" style={{ gap: 14, flexWrap: 'wrap' }}>
              <Kpi label="Minutos tarde acumulados" value={tardanzas.totalMin} tone={tardanzas.supera ? 'critical' : ''} />
              <Kpi label="Tolerancia del período" value={tardanzas.tolerancia} />
              {tardanzas.supera && <div className="aviso-fichaje" style={{ alignSelf: 'center' }}><AlertTriangle size={16} /><span>Superaste la tolerancia de llegadas tarde de este período.</span></div>}
            </div>
          </Card>
        )}

        <Card>
          <CardHead title="Mis recibos de sueldo" sub="Firmalos para confirmar que los recibiste." />
          {misRecibos.length === 0 ? <Empty icon={FileText}>Todavía no tenés recibos de sueldo emitidos.</Empty> : (
            <div className="stack" style={{ padding: '0 18px 14px', gap: 10 }}>
              {misRecibos.map((r) => (
                <div className="row" key={r.id} style={{ borderBottom: '1px solid var(--border)', paddingBottom: 10 }}>
                  <div className="grow">
                    <b>{MESES[r.mes - 1]} {r.anio} · {r.quincena}.ª quincena</b>
                    <div className="muted small">{r.codigo} · neto {fmtMoney(r.netoAPagar)}</div>
                  </div>
                  <Badge tone={r.estado === 'Firmado' ? 'good' : r.estado === 'Cancelado' ? 'critical' : 'warning'}>{r.estado}</Badge>
                  <Btn size="sm" variant={r.estado === 'Pendiente de firma' ? 'primary' : ''} to={`/recibos/${r.id}`}>{r.estado === 'Pendiente de firma' ? 'Ver y firmar' : 'Ver'}</Btn>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <CardHead title="Mis pedidos de corrección" sub="Si te olvidaste de fichar, fichaste mal o necesitás cargar otro día. Lo aprueba tu encargado; hasta entonces no cambia nada." />
          <TablaPedidos rows={misPedidos} propios />
        </Card>
      </div>
      {f.modalFoto}
      {pedir && <FormPedido usuarioId={usuario.id} {...pedir} onClose={() => setPedir(null)} />}
    </>
  )
}

function ListaMarcas({ marcas, onAnular }) {
  return (
    <div className="timeline" style={{ padding: '0 18px' }}>
      {marcas.map((m) => (
        <div className="ev" key={m.id} style={m.anulada ? { opacity: 0.55, textDecoration: 'line-through' } : undefined}>
          <b className="mono" style={{ minWidth: 48 }}>{fmtHora(horaOficial(m))}</b>
          <Badge tone={TONO_MARCA[m.tipo]}>{m.tipo}</Badge>
          <span className="grow small">
            {m.observacion && <span>{m.observacion} </span>}
            {m.origen === 'Corrección' && <Badge tone="warning">Corrección: {m.motivo}</Badge>}
            {m.anulada && <span className="muted"> Anulada: {m.motivoAnulacion}</span>}
            {difiereReloj(m) && <span className="muted"> · el celular marcaba {fmtHora(m.hora)}</span>}
            {m.lat != null && <> · <a href={mapa(m)} target="_blank" rel="noreferrer"><MapPin size={12} style={{ verticalAlign: -1 }} /> ubicación{m.precision ? ` (±${m.precision} m)` : ''}</a></>}
          </span>
          {m.foto && <StoredImg src={m.foto} style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: 6 }} />}
          {onAnular && !m.anulada && <Btn size="sm" variant="ghost" icon={Ban} onClick={() => onAnular(m)}>Anular</Btn>}
        </div>
      ))}
    </div>
  )
}

function TablaJornadas({ rows, exportTitle, sinPersona, onRow }) {
  const { data } = useApp()
  const pend = new Set(data.solicitudes_fichaje.filter((x) => x.estado === 'Pendiente').map((x) => x.usuarioId + '|' + x.fecha))
  const persona = (r) => data.usuarios.find((u) => u.id === r.usuarioId)?.nombre || '—'
  return (
    <DataTable rows={rows} onRow={onRow} exportTitle={exportTitle} initialSort={{ key: 'fecha', dir: 'desc' }} empty="Sin jornadas en el período." columns={[
      { key: 'fecha', label: 'Fecha', primary: sinPersona, render: (r) => fmtDate(r.fecha), value: (r) => r.fecha },
      ...(sinPersona ? [] : [{ key: 'persona', label: 'Persona', primary: true, value: persona }]),
      { key: 'entrada', label: 'Entrada', value: (r) => fmtHora(r.entrada) },
      { key: 'salida', label: 'Salida', value: (r) => (r.abierta ? 'En curso' : fmtHora(r.salida)) },
      { key: 'pausa', label: 'Pausa', right: true, value: (r) => r.pausa, render: (r) => fmtHoras(r.pausa), exportar: (r) => fmtHoras(r.pausa) },
      { key: 'trabajado', label: 'Trabajado', right: true, value: (r) => r.trabajado, render: (r) => fmtHoras(r.trabajado), exportar: (r) => fmtHoras(r.trabajado) },
      { key: 'extra', label: 'Extra', right: true, value: (r) => r.extra, render: (r) => (r.extra ? fmtHoras(r.extra) : '—') },
      { key: 'inc', label: 'Observaciones', value: (r) => [...r.incidencias, r.corregida ? 'Corregida' : ''].filter(Boolean).join(', '),
        render: (r) => <span className="row" style={{ gap: 4 }}>{r.abierta && <Badge tone="good">En curso</Badge>}{r.incidencias.map((i) => <Badge key={i} tone="critical">{i}</Badge>)}{r.corregida && <Badge tone="warning">Corregida</Badge>}{pend.has(r.id) && <Badge tone="info">Corrección pedida</Badge>}{!r.abierta && !r.incidencias.length && !r.corregida && !pend.has(r.id) && <span className="muted">—</span>}</span> },
    ]} />
  )
}

// ---------- Asistencia del equipo ----------
export function Asistencia() {
  const { data, usuario } = useApp()
  const [params] = useSearchParams()
  const [tab, setTab] = useState(params.get('tab') || 'hoy')
  useEffect(() => { const x = params.get('tab'); if (x) setTab(x) }, [params])
  const pendientes = data.solicitudes_fichaje.filter((x) => x.estado === 'Pendiente')
  const [f, setF] = useState({ desde: primerDiaMes(), hasta: hoy(), persona: '', solo: false })
  const [detalle, setDetalle] = useState(null)
  const [manual, setManual] = useState(false)
  const equipo = data.usuarios.filter((u) => u.activo && u.rol !== 'Pendiente')
  const rows = useMemo(() => jornadas(data, { desde: f.desde, hasta: f.hasta, usuarioId: f.persona || undefined }), [data, f.desde, f.hasta, f.persona])
  const filtradas = f.solo ? rows.filter((r) => r.incidencias.length || r.corregida) : rows
  if (!puede(usuario, 'asistencia')) return <Empty>No tenés permiso para ver la asistencia del equipo.</Empty>
  return (
    <>
      <PageHead crumbs={[...C0, { label: 'Asistencia' }]} title="Asistencia del equipo" desc="Quién está trabajando, jornadas, horas extra y pedidos de corrección. Ninguna marca cambia sin aprobación y todo queda en la auditoría.">
        <Btn icon={Plus} onClick={() => setManual(true)}>Cargar fichaje de otro día</Btn>
      </PageHead>
      <div className="tabs">
        {[['hoy', 'Ahora'], ['pedidos', `Pedidos de corrección${pendientes.length ? ` (${pendientes.length})` : ''}`], ['jornadas', 'Jornadas'], ['totales', 'Totales por persona']].map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {tab === 'hoy' && <Ahora equipo={equipo} onVer={setDetalle} />}
      {tab === 'pedidos' && <PedidosEquipo />}
      {['jornadas', 'totales'].includes(tab) && (
        <Card>
          <div className="toolbar">
            <Field label="Desde"><Input type="date" value={f.desde} onChange={(e) => setF({ ...f, desde: e.target.value })} /></Field>
            <Field label="Hasta"><Input type="date" value={f.hasta} onChange={(e) => setF({ ...f, hasta: e.target.value })} /></Field>
            <Field label="Persona" className="grow"><Select placeholder="Todo el equipo" value={f.persona} onChange={(e) => setF({ ...f, persona: e.target.value })} options={data.usuarios.map((u) => ({ value: u.id, label: u.nombre }))} /></Field>
            {tab === 'jornadas' && <label className="row small" style={{ paddingBottom: 8 }}><input type="checkbox" checked={f.solo} onChange={(e) => setF({ ...f, solo: e.target.checked })} />Solo con problemas o corregidas</label>}
          </div>
          {tab === 'jornadas'
            ? <TablaJornadas rows={filtradas} exportTitle={`Jornadas ${fmtDate(f.desde)} a ${fmtDate(f.hasta)}`} onRow={(r) => setDetalle({ usuarioId: r.usuarioId, fecha: r.fecha })} />
            : <Totales rows={rows} desde={f.desde} hasta={f.hasta} />}
        </Card>
      )}
      {detalle && <DetalleJornada {...detalle} onClose={() => setDetalle(null)} />}
      {manual && <ElegirJornada equipo={equipo} onClose={() => setManual(false)} onOk={(d) => { setManual(false); setDetalle(d) }} />}
    </>
  )
}

function Ahora({ equipo, onVer }) {
  const { data } = useApp()
  const ahora = useAhora(30000)
  const filas = equipo.map((u) => {
    const e = estadoActual(data, u.id, ahora)
    const fecha = e.estado === 'Sin fichar' ? hoy() : e.fecha
    const marcas = marcasDe(data, u.id, fecha)
    const r = resumirJornada(marcas, { abierta: e.estado !== 'Sin fichar', ahora })
    const estado = e.estado === 'Sin fichar' && marcas.some((m) => m.tipo === 'Salida') ? 'Jornada terminada' : e.estado
    const ultima = marcas[marcas.length - 1]
    return { id: u.id, nombre: u.nombre, rol: u.rol, estado, fecha, ultima, olvido: e.olvido, ...r }
  })
  const n = (s) => filas.filter((x) => x.estado === s).length
  return (
    <div className="stack">
      <div className="grid g4">
        <Kpi label="Trabajando" value={n('Trabajando')} tone="good" />
        <Kpi label="En pausa" value={n('En pausa')} tone="warning" />
        <Kpi label="Terminaron la jornada" value={n('Jornada terminada')} tone="neutral" />
        <Kpi label="Sin fichar hoy" value={n('Sin fichar')} tone="critical" />
      </div>
      <Card>
        <CardHead title="Equipo ahora" sub="Se actualiza solo. Tocá una persona para ver o corregir sus marcas." />
        {filas.length === 0 ? <Empty icon={Users}>No hay usuarios activos.</Empty> : (
          <DataTable rows={filas} onRow={(r) => onVer({ usuarioId: r.id, fecha: r.fecha })} exportTitle={`Asistencia ${fmtDate(hoy())}`} columns={[
            { key: 'nombre', label: 'Persona', primary: true },
            { key: 'estado', label: 'Estado', render: (r) => <span className="row" style={{ gap: 4 }}><Badge tone={TONO_ESTADO[r.estado]}>{r.estado}</Badge>{r.olvido && <Badge tone="critical">Sin salida {fmtDate(r.olvido)}</Badge>}</span>, value: (r) => r.estado },
            { key: 'entrada', label: 'Entrada', value: (r) => fmtHora(r.entrada) },
            { key: 'ultima', label: 'Última marca', value: (r) => (r.ultima ? `${r.ultima.tipo} ${fmtHora(horaOficial(r.ultima))}` : '—') },
            { key: 'trabajado', label: 'Trabajado', right: true, value: (r) => r.trabajado, render: (r) => fmtHoras(r.trabajado) },
            { key: 'ubic', label: 'Ubicación', noExport: true, sortable: false, render: (r) => (r.ultima?.lat != null ? <a href={mapa(r.ultima)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}><MapPin size={13} style={{ verticalAlign: -2 }} /> Ver</a> : '—') },
          ]} />
        )}
      </Card>
    </div>
  )
}

function Totales({ rows, desde, hasta }) {
  const { data } = useApp()
  const porPersona = new Map()
  for (const r of rows) {
    const t = porPersona.get(r.usuarioId) || { id: r.usuarioId, nombre: data.usuarios.find((u) => u.id === r.usuarioId)?.nombre || '—', dias: 0, trabajado: 0, pausa: 0, extra: 0, faltante: 0, problemas: 0 }
    t.dias += 1; t.trabajado += r.trabajado; t.pausa += r.pausa; t.extra += r.extra; t.faltante += r.faltante; t.problemas += r.incidencias.length ? 1 : 0
    porPersona.set(r.usuarioId, t)
  }
  const h = (k) => ({ right: true, value: (r) => r[k], render: (r) => fmtHoras(r[k]), exportar: (r) => fmtHoras(r[k]) })
  return (
    <>
      <div className="muted small" style={{ padding: '0 16px 10px' }}>Jornada de referencia: {REGLAS.jornadaHoras || 0} h por día (se cambia en Configuración → Reglas). Las extras y faltantes se calculan por día.</div>
      <DataTable rows={[...porPersona.values()]} exportTitle={`Totales de asistencia ${fmtDate(desde)} a ${fmtDate(hasta)}`} initialSort={{ key: 'nombre', dir: 'asc' }} empty="Sin jornadas en el período." columns={[
        { key: 'nombre', label: 'Persona', primary: true },
        { key: 'dias', label: 'Días trabajados', right: true },
        { key: 'trabajado', label: 'Horas trabajadas', ...h('trabajado') },
        { key: 'extra', label: 'Horas extra', ...h('extra') },
        { key: 'faltante', label: 'Horas faltantes', ...h('faltante') },
        { key: 'pausa', label: 'Pausas', ...h('pausa') },
        { key: 'problemas', label: 'Días con problemas', right: true },
      ]} />
    </>
  )
}

function ElegirJornada({ equipo, onClose, onOk }) {
  const [u, setU] = useState('')
  const [fecha, setFecha] = useState(hoy())
  return (
    <Modal title="Cargar fichaje de otro día" onClose={onClose} footer={<><Btn onClick={onClose}>Volver</Btn><Btn variant="primary" disabled={!u || !fecha} onClick={() => onOk({ usuarioId: u, fecha })}>Continuar</Btn></>}>
      <p style={{ marginTop: 0 }} className="muted">Para cuando alguien se olvidó de fichar o no tenía el celular. Se crea un pedido que tiene que aprobar otra persona con permiso de asistencia.</p>
      <Field label="Persona" req><Select placeholder="Elegí…" value={u} onChange={(e) => setU(e.target.value)} options={equipo.map((x) => ({ value: x.id, label: x.nombre }))} /></Field>
      <Field label="Fecha de la jornada" req><Input type="date" value={fecha} max={hoy()} onChange={(e) => setFecha(e.target.value)} /></Field>
    </Modal>
  )
}

function DetalleJornada({ usuarioId, fecha, onClose }) {
  const { data } = useApp()
  const [pedir, setPedir] = useState(null)
  const persona = data.usuarios.find((u) => u.id === usuarioId)
  const todas = data.fichajes.filter((m) => m.usuarioId === usuarioId && m.fecha === fecha).sort((a, b) => String(horaOficial(a)).localeCompare(String(horaOficial(b))))
  const e = estadoActual(data, usuarioId)
  const r = resumirJornada(todas.filter((m) => !m.anulada), { abierta: e.fecha === fecha && e.estado !== 'Sin fichar' })
  const pedidos = data.solicitudes_fichaje.filter((x) => x.usuarioId === usuarioId && x.fecha === fecha)
  return (
    <Modal size="lg" title={`${persona?.nombre || 'Persona'} · ${fmtDate(fecha)}`} onClose={onClose} footer={<Btn variant="primary" icon={FilePen} onClick={() => setPedir({})}>Pedir corrección</Btn>}>
      <div className="fichaje-cifras" style={{ marginBottom: 12 }}>
        <div><small>Entrada</small><b className="mono">{fmtHora(r.entrada)}</b></div>
        <div><small>Salida</small><b className="mono">{fmtHora(r.salida)}</b></div>
        <div><small>Trabajado</small><b className="mono">{fmtHoras(r.trabajado)}</b></div>
        <div><small>Extra</small><b className="mono">{r.extra ? fmtHoras(r.extra) : '—'}</b></div>
      </div>
      {r.incidencias.length > 0 && <div className="row" style={{ gap: 4, marginBottom: 8 }}>{r.incidencias.map((i) => <Badge key={i} tone="critical">{i}</Badge>)}</div>}
      {todas.length === 0 ? <Empty icon={Clock}>No hay marcas este día.</Empty> : <ListaMarcas marcas={todas} onAnular={(m) => setPedir({ accion: 'anular', marcaId: m.id })} />}
      {pedidos.length > 0 && <div style={{ marginTop: 14 }}><b>Pedidos de corrección de este día</b><TablaPedidos rows={pedidos} /></div>}
      {pedir && <FormPedido usuarioId={usuarioId} fecha={fecha} fijarFecha {...pedir} onClose={() => setPedir(null)} />}
    </Modal>
  )
}

// ---------- Pedidos de corrección (siempre pasan por aprobación) ----------
const ACCIONES_PEDIDO = [
  { value: 'agregar', label: 'Me olvidé de fichar: agregar una marca' },
  { value: 'cambiar', label: 'Corregir la hora de una marca' },
  { value: 'anular', label: 'Anular una marca equivocada' },
]
export function describirPedido(p) {
  if (p.accion === 'agregar') return `Agregar ${p.tipo} ${fmtHora(p.hora)}`
  if (p.accion === 'cambiar') return `Cambiar ${p.tipo} ${fmtHora(p.horaAnterior)} → ${fmtHora(p.hora)}`
  return `Anular ${p.tipo} ${fmtHora(p.horaAnterior)}`
}
// Nadie aprueba un pedido propio ni uno que cargó (salvo el Administrador)
export const puedeAprobar = (usuario, p) => puede(usuario, 'asistencia') && (usuario.rol === 'Administrador' || (p.usuarioId !== usuario.id && p.solicitadoPor !== usuario.id))

function FormPedido({ usuarioId, fecha: fechaInicial, accion = 'agregar', tipo = 'Entrada', marcaId = '', fijarFecha, onClose }) {
  const { data, usuario, add } = useApp()
  const toast = useToast()
  const [v, setV] = useState({ fecha: fechaInicial || hoy(), accion, tipo, marcaId, hora: '', diaSiguiente: false, motivo: '' })
  const set = (k) => (e) => setV({ ...v, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const persona = data.usuarios.find((u) => u.id === usuarioId)
  const marcas = marcasDe(data, usuarioId, v.fecha)
  const marca = marcas.find((m) => m.id === v.marcaId)
  const enviar = () => {
    if (!v.fecha || v.fecha > hoy()) return toast('Elegí una fecha de hoy o anterior.', 'error')
    if (v.accion !== 'agregar' && !marca) return toast('Elegí la marca.', 'error')
    if (v.accion !== 'anular' && !v.hora) return toast('Poné la hora.', 'error')
    if (!v.motivo.trim()) return toast('Contá el motivo.', 'error')
    let hora = null
    if (v.accion !== 'anular') {
      hora = new Date(`${v.diaSiguiente ? sumarDia(v.fecha) : v.fecha}T${v.hora}:00`).toISOString()
      if (new Date(hora) > new Date()) return toast('No se puede pedir una marca a futuro.', 'error')
    }
    const p = {
      usuarioId, solicitadoPor: usuario.id, fecha: v.fecha, accion: v.accion, tipo: v.accion === 'agregar' ? v.tipo : marca.tipo,
      hora, marcaId: marca?.id || null, horaAnterior: marca ? horaOficial(marca) : null, motivo: v.motivo.trim(), estado: 'Pendiente',
    }
    add('solicitudes_fichaje', p, `Pedido de corrección de fichaje de ${persona?.nombre}: ${describirPedido(p)} (${fmtDate(v.fecha)})`)
    toast('Pedido enviado. Queda pendiente hasta que lo aprueben.')
    onClose()
  }
  return (
    <Modal title={`Pedir corrección${usuarioId !== usuario.id ? ` · ${persona?.nombre}` : ''}`} onClose={onClose} footer={<><Btn onClick={onClose}>Volver</Btn><Btn variant="primary" onClick={enviar}>Enviar para aprobación</Btn></>}>
      <div className="stack" style={{ gap: 12 }}>
        <Field label="Fecha de la jornada" req><Input type="date" value={v.fecha} max={hoy()} disabled={fijarFecha} onChange={(e) => setV({ ...v, fecha: e.target.value, marcaId: '' })} /></Field>
        <Field label="Qué hay que corregir" req><Select value={v.accion} onChange={(e) => setV({ ...v, accion: e.target.value, marcaId: e.target.value === 'agregar' ? '' : v.marcaId })} options={ACCIONES_PEDIDO} /></Field>
        {v.accion === 'agregar'
          ? <Field label="Tipo de marca" req><Select value={v.tipo} onChange={set('tipo')} options={TIPOS_MARCA} /></Field>
          : <Field label="Marca" req hint={marcas.length ? '' : 'No hay marcas ese día.'}><Select placeholder="Elegí…" value={v.marcaId} onChange={set('marcaId')} options={marcas.map((m) => ({ value: m.id, label: `${m.tipo} ${fmtHora(horaOficial(m))}` }))} /></Field>}
        {v.accion !== 'anular' && (
          <div className="row" style={{ alignItems: 'flex-end', gap: 10 }}>
            <Field label={v.accion === 'cambiar' ? 'Hora correcta' : 'Hora'} req><Input type="time" value={v.hora} onChange={set('hora')} /></Field>
            <label className="row small" style={{ paddingBottom: 8 }}><input type="checkbox" checked={v.diaSiguiente} onChange={set('diaSiguiente')} />Al día siguiente (turno noche)</label>
          </div>
        )}
        <Field label="Motivo" req><Textarea value={v.motivo} onChange={set('motivo')} placeholder="Ej.: me quedé sin batería y salí a las 17:00" /></Field>
      </div>
    </Modal>
  )
}

function useResolverPedido() {
  const { data, usuario, add, update } = useApp()
  const toast = useToast()
  const nombreDe = (id) => data.usuarios.find((u) => u.id === id)?.nombre || '—'
  const aprobar = (p) => {
    if (!puedeAprobar(usuario, p)) return toast('No podés aprobar un pedido tuyo o que cargaste vos.', 'error')
    const marca = p.marcaId && data.fichajes.find((m) => m.id === p.marcaId)
    if (p.accion !== 'agregar' && (!marca || marca.anulada)) return toast('La marca de este pedido ya no existe o ya fue anulada. Rechazalo.', 'error')
    const ref = `pedido de ${nombreDe(p.usuarioId)} (${fmtDate(p.fecha)})`
    if (marca) update('fichajes', marca.id, { anulada: true, motivoAnulacion: p.accion === 'cambiar' ? `Hora corregida: ${p.motivo}` : p.motivo, anuladaPor: usuario.id, anuladaEn: ahoraISO(), solicitudId: p.id }, `Anulación de fichaje por ${ref}`, p.motivo)
    if (p.accion !== 'anular') add('fichajes', { usuarioId: p.usuarioId, tipo: p.tipo, fecha: p.fecha, hora: p.hora, origen: 'Corrección', motivo: p.motivo, solicitudId: p.id, aprobadoPor: usuario.id }, `Marca agregada por ${ref}: ${p.tipo} ${fmtHora(p.hora)}`)
    update('solicitudes_fichaje', p.id, { estado: 'Aprobada', resueltoPor: usuario.id, resueltoEn: ahoraISO() }, `Aprobación de ${ref}`, describirPedido(p))
    toast('Pedido aprobado y aplicado.')
  }
  const rechazar = (p, motivo) => {
    update('solicitudes_fichaje', p.id, { estado: 'Rechazada', resueltoPor: usuario.id, resueltoEn: ahoraISO(), motivoRechazo: motivo }, `Rechazo de pedido de ${nombreDe(p.usuarioId)} (${fmtDate(p.fecha)})`, motivo)
    toast('Pedido rechazado.')
  }
  return { aprobar, rechazar }
}

function TablaPedidos({ rows, propios }) {
  const { data, usuario } = useApp()
  const { aprobar, rechazar } = useResolverPedido()
  const [rech, setRech] = useState(null)
  const nombreDe = (id) => data.usuarios.find((u) => u.id === id)?.nombre || '—'
  const orden = [...rows].sort((a, b) => (b.estado === 'Pendiente') - (a.estado === 'Pendiente') || String(b.creadoEn).localeCompare(String(a.creadoEn)))
  return (
    <>
      <DataTable rows={orden} empty={propios ? 'No hiciste pedidos de corrección.' : 'No hay pedidos.'} columns={[
        { key: 'fecha', label: 'Jornada', render: (r) => fmtDate(r.fecha), value: (r) => r.fecha },
        ...(propios ? [] : [{ key: 'persona', label: 'Persona', value: (r) => nombreDe(r.usuarioId) }]),
        { key: 'pedido', label: 'Pedido', primary: true, value: describirPedido },
        { key: 'motivo', label: 'Motivo', value: (r) => r.motivo + (r.solicitadoPor && r.solicitadoPor !== r.usuarioId ? ` (cargado por ${nombreDe(r.solicitadoPor)})` : '') },
        { key: 'estado', label: 'Estado', render: (r) => <Badge>{r.estado}</Badge>, value: (r) => r.estado },
        { key: 'resp', label: 'Respuesta', value: (r) => (r.estado === 'Pendiente' ? '—' : `${nombreDe(r.resueltoPor)} · ${fmtDateTime(r.resueltoEn)}${r.motivoRechazo ? ` · ${r.motivoRechazo}` : ''}`) },
        ...(propios ? [] : [{ key: 'acts', label: '', acts: true, sortable: false, noExport: true, render: (r) => r.estado !== 'Pendiente' ? null : puedeAprobar(usuario, r)
          ? <span className="row" style={{ gap: 6 }}><Btn size="sm" variant="primary" icon={Check} onClick={(e) => { e.stopPropagation(); aprobar(r) }}>Aprobar</Btn><Btn size="sm" icon={X} onClick={(e) => { e.stopPropagation(); setRech(r) }}>Rechazar</Btn></span>
          : <span className="muted small">Lo aprueba otra persona</span> }]),
      ]} />
      {rech && <Confirm danger title="Rechazar pedido" okLabel="Rechazar" pedirMotivo="Motivo del rechazo" text={`${nombreDe(rech.usuarioId)} · ${fmtDate(rech.fecha)}: ${describirPedido(rech)}`} onCancel={() => setRech(null)} onOk={(m) => { rechazar(rech, m); setRech(null) }} />}
    </>
  )
}

function PedidosEquipo() {
  const { data } = useApp()
  const [estado, setEstado] = useState('Pendiente')
  const rows = data.solicitudes_fichaje.filter((x) => !estado || x.estado === estado)
  return (
    <Card>
      <div className="toolbar">
        <Field label="Estado"><Select placeholder="Todos" value={estado} onChange={(e) => setEstado(e.target.value)} options={['Pendiente', 'Aprobada', 'Rechazada']} /></Field>
        <span className="muted small grow" style={{ paddingBottom: 8 }}>Las marcas solo cambian cuando se aprueba el pedido. Nadie aprueba sus propios pedidos ni los que cargó (salvo el Administrador).</span>
      </div>
      <TablaPedidos rows={rows} />
    </Card>
  )
}
