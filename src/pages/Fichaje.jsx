import { useEffect, useMemo, useState } from 'react'
import { Clock, LogIn, LogOut, Coffee, Play, MapPin, Camera, Plus, Ban, AlertTriangle, Users } from 'lucide-react'
import { useApp } from '../lib/store'
import { REGLAS } from '../lib/catalogs'
import { puede } from '../lib/domain'
import {
  ACCIONES, TIPOS_MARCA, TONO_ESTADO, estadoActual, marcasDe, resumirJornada, jornadas, horaOficial, difiereReloj, fmtHora, fmtHoras,
} from '../lib/fichaje'
import { ahoraISO, compressImage, fmtDate, fmtDateTime, hoy } from '../lib/utils'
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
  const jor = useMemo(() => jornadas(data, { usuarioId: usuario.id, desde: sumarDia(hoy(), -45) }), [data, usuario.id])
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
            {f.e.olvido && <div className="aviso-fichaje"><AlertTriangle size={16} />No fichaste la salida del {fmtDate(f.e.olvido)}. Avisale a tu encargado para que la corrija.</div>}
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
          <CardHead title="Marcas de la jornada" sub={f.marcas.length ? fmtDate(f.marcas[0].fecha) : 'Todavía no hay marcas.'} />
          {f.marcas.length === 0 ? <Empty icon={Clock}>Cuando fiches, tus marcas aparecen acá.</Empty> : <ListaMarcas marcas={f.marcas} />}
        </Card>

        <Card>
          <CardHead title="Mis jornadas" sub="Últimos 45 días." />
          <TablaJornadas rows={jor} exportTitle={`Fichajes de ${usuario.nombre}`} sinPersona />
        </Card>
      </div>
      {f.modalFoto}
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
        render: (r) => <span className="row" style={{ gap: 4 }}>{r.abierta && <Badge tone="good">En curso</Badge>}{r.incidencias.map((i) => <Badge key={i} tone="critical">{i}</Badge>)}{r.corregida && <Badge tone="warning">Corregida</Badge>}{!r.abierta && !r.incidencias.length && !r.corregida && <span className="muted">—</span>}</span> },
    ]} />
  )
}

// ---------- Asistencia del equipo ----------
export function Asistencia() {
  const { data, usuario } = useApp()
  const [tab, setTab] = useState('hoy')
  const [f, setF] = useState({ desde: primerDiaMes(), hasta: hoy(), persona: '', solo: false })
  const [detalle, setDetalle] = useState(null)
  const [manual, setManual] = useState(false)
  const equipo = data.usuarios.filter((u) => u.activo && u.rol !== 'Pendiente')
  const rows = useMemo(() => jornadas(data, { desde: f.desde, hasta: f.hasta, usuarioId: f.persona || undefined }), [data, f.desde, f.hasta, f.persona])
  const filtradas = f.solo ? rows.filter((r) => r.incidencias.length || r.corregida) : rows
  if (!puede(usuario, 'asistencia')) return <Empty>No tenés permiso para ver la asistencia del equipo.</Empty>
  return (
    <>
      <PageHead crumbs={[...C0, { label: 'Asistencia' }]} title="Asistencia del equipo" desc="Quién está trabajando, jornadas, horas extra y corrección de fichajes. Toda corrección queda en la auditoría.">
        <Btn icon={Plus} onClick={() => setManual(true)}>Cargar fichaje manual</Btn>
      </PageHead>
      <div className="tabs">
        {[['hoy', 'Ahora'], ['jornadas', 'Jornadas'], ['totales', 'Totales por persona']].map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {tab === 'hoy' && <Ahora equipo={equipo} onVer={setDetalle} />}
      {tab !== 'hoy' && (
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
    <Modal title="Cargar fichaje manual" onClose={onClose} footer={<><Btn onClick={onClose}>Volver</Btn><Btn variant="primary" disabled={!u || !fecha} onClick={() => onOk({ usuarioId: u, fecha })}>Continuar</Btn></>}>
      <p style={{ marginTop: 0 }} className="muted">Para cuando alguien se olvidó de fichar o no tenía el celular.</p>
      <Field label="Persona" req><Select placeholder="Elegí…" value={u} onChange={(e) => setU(e.target.value)} options={equipo.map((x) => ({ value: x.id, label: x.nombre }))} /></Field>
      <Field label="Fecha de la jornada" req><Input type="date" value={fecha} max={hoy()} onChange={(e) => setFecha(e.target.value)} /></Field>
    </Modal>
  )
}

function DetalleJornada({ usuarioId, fecha, onClose }) {
  const { data, usuario, add, update } = useApp()
  const toast = useToast()
  const [anular, setAnular] = useState(null)
  const [nueva, setNueva] = useState({ tipo: 'Entrada', hora: '', diaSiguiente: false, motivo: '' })
  const persona = data.usuarios.find((u) => u.id === usuarioId)
  const todas = data.fichajes.filter((m) => m.usuarioId === usuarioId && m.fecha === fecha).sort((a, b) => String(horaOficial(a)).localeCompare(String(horaOficial(b))))
  const r = resumirJornada(todas.filter((m) => !m.anulada), { abierta: estadoActual(data, usuarioId).fecha === fecha && estadoActual(data, usuarioId).estado !== 'Sin fichar' })
  const agregar = () => {
    if (!nueva.hora || !nueva.motivo.trim()) return toast('Completá la hora y el motivo.', 'error')
    const dia = nueva.diaSiguiente ? sumarDia(fecha) : fecha
    const hora = new Date(`${dia}T${nueva.hora}:00`).toISOString()
    add('fichajes', { usuarioId, tipo: nueva.tipo, fecha, hora, origen: 'Corrección', motivo: nueva.motivo.trim(), corregidoPor: usuario.id }, `Corrección de fichaje de ${persona?.nombre}: ${nueva.tipo} ${fmtDate(fecha)} ${nueva.hora}`)
    setNueva({ tipo: 'Salida', hora: '', diaSiguiente: false, motivo: '' })
    toast('Marca agregada.')
  }
  return (
    <Modal size="lg" title={`${persona?.nombre || 'Persona'} · ${fmtDate(fecha)}`} onClose={onClose}>
      <div className="fichaje-cifras" style={{ marginBottom: 12 }}>
        <div><small>Entrada</small><b className="mono">{fmtHora(r.entrada)}</b></div>
        <div><small>Salida</small><b className="mono">{fmtHora(r.salida)}</b></div>
        <div><small>Trabajado</small><b className="mono">{fmtHoras(r.trabajado)}</b></div>
        <div><small>Extra</small><b className="mono">{r.extra ? fmtHoras(r.extra) : '—'}</b></div>
      </div>
      {r.incidencias.length > 0 && <div className="row" style={{ gap: 4, marginBottom: 8 }}>{r.incidencias.map((i) => <Badge key={i} tone="critical">{i}</Badge>)}</div>}
      {todas.length === 0 ? <Empty icon={Clock}>No hay marcas este día.</Empty> : <ListaMarcas marcas={todas} onAnular={setAnular} />}
      <div className="card" style={{ marginTop: 14 }}>
        <div className="card-pad stack" style={{ gap: 10 }}>
          <b>Agregar una marca</b>
          <div className="row" style={{ alignItems: 'flex-end', gap: 10 }}>
            <Field label="Tipo"><Select value={nueva.tipo} onChange={(e) => setNueva({ ...nueva, tipo: e.target.value })} options={TIPOS_MARCA} /></Field>
            <Field label="Hora" req><Input type="time" value={nueva.hora} onChange={(e) => setNueva({ ...nueva, hora: e.target.value })} /></Field>
            <label className="row small" style={{ paddingBottom: 8 }}><input type="checkbox" checked={nueva.diaSiguiente} onChange={(e) => setNueva({ ...nueva, diaSiguiente: e.target.checked })} />Al día siguiente (turno noche)</label>
          </div>
          <Field label="Motivo" req><Textarea value={nueva.motivo} onChange={(e) => setNueva({ ...nueva, motivo: e.target.value })} placeholder="Ej.: se olvidó de fichar la salida, confirmado con el encargado" /></Field>
          <div><Btn variant="primary" icon={Plus} onClick={agregar}>Agregar marca</Btn></div>
        </div>
      </div>
      {anular && <Confirm danger title="Anular marca" okLabel="Anular" pedirMotivo="Motivo" text={`${anular.tipo} de las ${fmtHora(horaOficial(anular))}. La marca queda tachada y registrada en la auditoría.`}
        onCancel={() => setAnular(null)}
        onOk={(motivo) => { update('fichajes', anular.id, { anulada: true, motivoAnulacion: motivo, anuladaPor: usuario.id, anuladaEn: ahoraISO() }, `Anulación de fichaje de ${persona?.nombre}: ${anular.tipo} ${fmtDateTime(horaOficial(anular))}`, motivo); setAnular(null); toast('Marca anulada.') }} />}
    </Modal>
  )
}
