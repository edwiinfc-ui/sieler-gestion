import { useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Plus, Trash2, ArrowUp, ArrowDown, Download, Upload, Sun, Moon, Monitor, Lock, ImagePlus, Eye } from 'lucide-react'
import { useApp, COLECCIONES } from '../lib/store'
import { useTheme } from '../lib/theme'
import {
  CONDICIONES_IVA, PERMISOS, TODOS_PERMISOS, REGLAS_DEFAULT, NOTIF_DEFAULT, BRANDING_DEFAULT, PERIODOS_TOLERANCIA,
  PORTADA_DEFAULT, TIPOS_AVISO, CATEGORIAS, UNIDADES, TIPOS_SERVICIO, CONDICIONES_VENTA, ESTADOS, ROLES_INFO, PERMISOS_ROL, REGLAS, NOTIF, ALICUOTAS,
} from '../lib/catalogs'
import { hoy, fmtDate, compressImage, blobToDataURL, uid, cuitValido } from '../lib/utils'
import { Badge, Btn, Card, CardHead, Field, Input, Modal, PageHead, Select, Textarea, useForm, useToast } from '../components/ui'
import { UsuariosTabla } from './Admin'
import { PortadaHero, Aviso, OpcionesAcceso } from './Login'

const TABS = [
  ['empresa', 'Empresa'], ['marca', 'Marca y apariencia'], ['portada', 'Pantalla de ingreso y avisos'], ['moneda', 'Moneda e impuestos'], ['unidades', 'Unidades de medida'],
  ['categorias', 'Categorías'], ['estados', 'Estados'], ['tipos', 'Tipos de servicio'], ['stock', 'Stock mínimo'],
  ['reglas', 'Reglas de aprobación'], ['notificaciones', 'Notificaciones'], ['usuarios', 'Usuarios'], ['permisos', 'Roles y permisos'], ['respaldo', 'Respaldo'],
]
const TONOS = [{ value: 'neutral', label: 'Gris' }, { value: 'info', label: 'Azul' }, { value: 'good', label: 'Verde' }, { value: 'warning', label: 'Amarillo' }, { value: 'critical', label: 'Rojo' }]
const ENTIDADES = [['servicio', 'Servicios'], ['proyecto', 'Proyectos'], ['cotizacion', 'Cotizaciones'], ['comprobante', 'Comprobantes'], ['documento', 'Contratos y documentos'], ['herramienta', 'Herramientas'], ['recibo', 'Recibos de sueldo']]

const clon = (x) => JSON.parse(JSON.stringify(x))
const quitarMeta = (o) => { if (!o) return {}; const { id, creadoEn, creadoPor, actualizadoEn, ...r } = o; return r }

export default function Configuracion() {
  const [sp, setSp] = useSearchParams()
  const tab = sp.get('tab') || 'empresa'
  const titulo = TABS.find((t) => t[0] === tab)?.[1]
  return (
    <>
      <PageHead crumbs={[{ label: 'Inicio', to: '/' }, { label: 'Configuración' }]} title="Configuración" desc="Todo lo que se adapta a la forma de trabajar de la empresa." />
      <div className="cfg">
        <nav className="cfg-nav no-print">
          <Select className="cfg-select" value={tab} onChange={(e) => setSp({ tab: e.target.value })} options={TABS.map(([v, l]) => ({ value: v, label: l }))} />
          {TABS.map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setSp({ tab: k })}>{l}</button>)}
        </nav>
        <section className="cfg-body" aria-label={titulo}>
          {tab === 'empresa' && <Empresa />}
          {tab === 'marca' && <Marca />}
          {tab === 'portada' && <Portada />}
          {tab === 'moneda' && <Moneda />}
          {tab === 'unidades' && <ListaSimple clave="unidades" titulo="Unidades de medida" actual={UNIDADES} desc="Las que se eligen al dar de alta un material." coleccion="materiales" campo="unidad" />}
          {tab === 'categorias' && <Categorias />}
          {tab === 'estados' && <Estados />}
          {tab === 'tipos' && <ListaSimple clave="tiposServicio" titulo="Tipos de servicio" actual={TIPOS_SERVICIO} desc="Aparecen al crear un servicio y en los dashboards." coleccion="servicios" campo="tipo" />}
          {tab === 'stock' && <Stock />}
          {tab === 'reglas' && <Reglas />}
          {tab === 'notificaciones' && <Notificaciones />}
          {tab === 'usuarios' && <UsuariosTabla />}
          {tab === 'permisos' && <Permisos />}
          {tab === 'respaldo' && <Respaldo />}
        </section>
      </div>
    </>
  )
}

function useCatalogo() {
  const { data, guardarConfig } = useApp()
  const actual = quitarMeta(data.config.find((c) => c.id === 'catalogos'))
  return (patch, audit) => guardarConfig('catalogos', { ...actual, ...patch }, audit)
}

function Pie({ onGuardar, sucio, children }) {
  return <div className="cfg-pie">{children}<span className="grow" /><Btn variant="primary" disabled={sucio === false} onClick={onGuardar}>Guardar cambios</Btn></div>
}

// ---------------- Empresa ----------------
function Empresa() {
  const { empresa, guardarEmpresa } = useApp()
  const toast = useToast()
  const f = useForm(empresa)
  const guardar = () => {
    if (!f.validar({ razonSocial: 'La razón social es obligatoria.' })) return
    if (f.v.cuit && !cuitValido(f.v.cuit)) return f.setErrs({ cuit: 'El CUIT no es válido: revisá los números (el último dígito no coincide).' })
    if (f.v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(f.v.email).trim())) return f.setErrs({ email: 'El email no es válido.' })
    guardarEmpresa(f.v); toast('Datos de la empresa guardados.')
  }
  return (
    <Card>
      <CardHead title="Datos de la empresa" sub="Aparecen en los PDF de constancias, cotizaciones, contratos e informes." />
      <div className="card-pad grid g2">
        <Field label="Razón social" req err={f.errs.razonSocial}><Input value={f.v.razonSocial} onChange={f.set('razonSocial')} /></Field>
        <Field label="CUIT" err={f.errs.cuit}><Input value={f.v.cuit} inputMode="numeric" placeholder="30-12345678-9" onChange={f.set('cuit')} /></Field>
        <Field label="Condición frente al IVA"><Select placeholder="Seleccionar…" value={f.v.condicionIva} onChange={f.set('condicionIva')} options={CONDICIONES_IVA} /></Field>
        <Field label="Ingresos Brutos (IIBB)"><Input value={f.v.ingresosBrutos} onChange={f.set('ingresosBrutos')} /></Field>
        <Field label="Inicio de actividades"><Input type="date" value={f.v.inicioActividades} onChange={f.set('inicioActividades')} /></Field>
        <Field label="Punto(s) de venta" hint="Separados por coma. El primero se usa por defecto."><Input value={f.v.puntosVenta} onChange={f.set('puntosVenta')} /></Field>
        <Field label="Dirección" className="span2"><Input value={f.v.direccion} onChange={f.set('direccion')} /></Field>
        <Field label="Teléfono"><Input value={f.v.telefono} onChange={f.set('telefono')} /></Field>
        <Field label="Email" err={f.errs.email}><Input value={f.v.email} onChange={f.set('email')} /></Field>
        <Field label="Sitio web"><Input value={f.v.web || ''} onChange={f.set('web')} placeholder="sielerservicios.com" /></Field>
      </div>
      <Pie onGuardar={guardar} />
    </Card>
  )
}

// ---------------- Marca ----------------
const COLORES = ['#0b6fa8', '#0f5fa8', '#1d4ed8', '#0e7490', '#15803d', '#b45309', '#b91c1c', '#7c3aed', '#334155']
const ACENTOS = ['#29a8e0', '#f2b705', '#f97316', '#22c55e', '#06b6d4', '#e11d48', '#a3a3a3']
function LogoPrev({ b }) {
  const [err, setErr] = useState('')
  return b.logo && err !== b.logo ? <img src={b.logo} alt="Logo" onError={() => setErr(b.logo)} /> : <span>{(b.nombre || 'S')[0]}</span>
}

function Marca() {
  const { branding, guardarConfig } = useApp()
  const { pref, setPref } = useTheme()
  const toast = useToast()
  const [b, setB] = useState(branding)
  const file = useRef(null)
  const subirLogo = async (e) => {
    const fl = e.target.files[0]; e.target.value = ''
    if (!fl) return
    if (fl.type === 'image/svg+xml') return setB({ ...b, logo: await blobToDataURL(fl) })
    const blob = await compressImage(fl, 320, 0.9)
    setB({ ...b, logo: await blobToDataURL(blob) })
  }
  return (
    <div className="stack">
      <Card>
        <CardHead title="Marca" sub="Nombre, logo y colores que ven todos los usuarios." />
        <div className="card-pad grid g2">
          <Field label="Nombre del sistema"><Input value={b.nombre} onChange={(e) => setB({ ...b, nombre: e.target.value })} /></Field>
          <Field label="Subtítulo"><Input value={b.subtitulo} onChange={(e) => setB({ ...b, subtitulo: e.target.value })} /></Field>
          <Field label="Logo" hint="PNG, JPG o SVG. Se ve mejor con fondo transparente." className="span2">
            <div className="row">
              <div className="logo-prev"><LogoPrev b={b} /></div>
              <Btn icon={ImagePlus} onClick={() => file.current.click()}>Subir logo</Btn>
              {b.logo && <Btn variant="ghost" onClick={() => setB({ ...b, logo: '' })}>Quitar</Btn>}
              <input ref={file} type="file" accept="image/*" hidden onChange={subirLogo} />
            </div>
          </Field>
          <Field label="Color principal" hint="Botones, enlaces y selección.">
            <div className="row" style={{ gap: 6 }}>
              {COLORES.map((c) => <button key={c} className={`swatch ${b.color === c ? 'on' : ''}`} style={{ background: c }} onClick={() => setB({ ...b, color: c })} aria-label={c} />)}
              <input type="color" value={b.color} onChange={(e) => setB({ ...b, color: e.target.value })} className="swatch-input" aria-label="Otro color" />
            </div>
          </Field>
          <Field label="Color de acento" hint="Indicador de la sección activa.">
            <div className="row" style={{ gap: 6 }}>
              {ACENTOS.map((c) => <button key={c} className={`swatch ${b.acento === c ? 'on' : ''}`} style={{ background: c }} onClick={() => setB({ ...b, acento: c })} aria-label={c} />)}
              <input type="color" value={b.acento} onChange={(e) => setB({ ...b, acento: e.target.value })} className="swatch-input" aria-label="Otro acento" />
            </div>
          </Field>
        </div>
        <Pie onGuardar={() => { guardarConfig('branding', b, 'Cambio de marca'); toast('Marca guardada.') }}>
          <Btn variant="ghost" onClick={() => setB(BRANDING_DEFAULT)}>Volver a los valores originales</Btn>
        </Pie>
      </Card>
      <Card>
        <CardHead title="Tema y accesibilidad en este dispositivo" sub="Cada persona elige el suyo. Alto contraste: textos y bordes más marcados. Texto grande: todo un 15 % más grande." />
        <div className="card-pad stack" style={{ gap: 10 }}>
          <div className="row">{[['claro', Sun, 'Claro'], ['oscuro', Moon, 'Oscuro'], ['sistema', Monitor, 'Según el dispositivo']].map(([k, I, l]) => <Btn key={k} variant={pref === k ? 'primary' : ''} icon={I} onClick={() => setPref(k)}>{l}</Btn>)}</div>
          <OpcionesAcceso conTema={false} />
        </div>
      </Card>
    </div>
  )
}

// ---------------- Pantalla de ingreso y avisos ----------------
function Portada() {
  const { data, guardarConfig, empresa, branding } = useApp()
  const toast = useToast()
  const [p, setP] = useState(() => ({ ...clon(PORTADA_DEFAULT), ...quitarMeta(data.config.find((c) => c.id === 'portada')) }))
  const [ver, setVer] = useState(false)
  const set = (k) => (e) => setP({ ...p, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const setAviso = (id, patch) => setP({ ...p, avisos: p.avisos.map((a) => (a.id === id ? { ...a, ...patch } : a)) })
  const nuevo = () => setP({ ...p, avisos: [{ id: uid('av'), titulo: '', texto: '', tipo: 'info', desde: hoy(), hasta: '', activo: true, enSistema: true }, ...p.avisos] })
  const mover = (i, d) => { const l = [...p.avisos]; [l[i], l[i + d]] = [l[i + d], l[i]]; setP({ ...p, avisos: l }) }
  const guardar = () => {
    const avisos = p.avisos.filter((a) => a.titulo.trim() || a.texto.trim())
    guardarConfig('portada', { ...p, avisos }, 'Cambio de la pantalla de ingreso y avisos')
    setP({ ...p, avisos })
    toast('Pantalla de ingreso guardada.')
  }
  const sw = (k, l, hint, val, on) => (
    <label className="regla"><input type="checkbox" checked={!!val} onChange={on} /><span><b>{l}</b>{hint && <small>{hint}</small>}</span></label>
  )
  return (
    <div className="stack">
      <Card>
        <CardHead title="Pantalla de ingreso" sub="Lo que ve cualquier persona antes de poner su email y contraseña.">
          <Btn size="sm" icon={Eye} onClick={() => setVer(true)}>Vista previa</Btn>
        </CardHead>
        <div className="card-pad grid g2">
          <Field label="Texto chico de arriba" hint="Ej.: SIELER"><Input value={p.antetitulo} onChange={set('antetitulo')} /></Field>
          <Field label="Título"><Input value={p.titulo} onChange={set('titulo')} /></Field>
          <Field label="Descripción" className="span2"><Textarea value={p.texto} onChange={set('texto')} /></Field>
          <Field label="Servicios que se muestran" hint="Escribí y tocá Enter." className="span2"><Chips items={p.servicios || []} onChange={(servicios) => setP({ ...p, servicios })} /></Field>
          {sw('mostrarServicios', 'Mostrar la lista de servicios', '', p.mostrarServicios, set('mostrarServicios'))}
          {sw('mostrarContacto', 'Mostrar dirección, teléfono y email', 'Salen de Configuración → Empresa.', p.mostrarContacto, set('mostrarContacto'))}
        </div>
        <div className="card-pad muted small" style={{ paddingTop: 0 }}>El logo y los colores se cambian en Marca y apariencia.</div>
        <Pie onGuardar={guardar}><Btn variant="ghost" onClick={() => setP({ ...clon(PORTADA_DEFAULT), avisos: p.avisos })}>Volver a los textos originales</Btn></Pie>
      </Card>

      <Card>
        <CardHead title={`Avisos (${p.avisos.length})`} sub="Mensajes para el equipo: aparecen en la pantalla de ingreso y, si querés, arriba de todo dentro del sistema. Se muestran solo entre las fechas indicadas.">
          <Btn size="sm" variant="primary" icon={Plus} onClick={nuevo}>Nuevo aviso</Btn>
        </CardHead>
        <div className="card-pad stack">
          {p.avisos.length === 0 && <div className="muted">No hay avisos. Ej.: «El viernes 20 no se trabaja», «Recordá fichar al llegar a la obra».</div>}
          {p.avisos.map((a, i) => (
            <div key={a.id} className="cat-fila">
              <div className="grid g2">
                <Field label="Título"><Input value={a.titulo} onChange={(e) => setAviso(a.id, { titulo: e.target.value })} placeholder="Ej.: Feriado" /></Field>
                <Field label="Tipo"><Select value={a.tipo} onChange={(e) => setAviso(a.id, { tipo: e.target.value })} options={TIPOS_AVISO} /></Field>
                <Field label="Mensaje" className="span2"><Textarea value={a.texto} onChange={(e) => setAviso(a.id, { texto: e.target.value })} /></Field>
                <Field label="Mostrar desde"><Input type="date" value={a.desde || ''} onChange={(e) => setAviso(a.id, { desde: e.target.value })} /></Field>
                <Field label="Hasta" hint="Vacío = sin vencimiento."><Input type="date" value={a.hasta || ''} onChange={(e) => setAviso(a.id, { hasta: e.target.value })} /></Field>
              </div>
              <div className="row" style={{ gap: 16 }}>
                <label className="check"><input type="checkbox" checked={a.activo !== false} onChange={(e) => setAviso(a.id, { activo: e.target.checked })} />Activo</label>
                <label className="check"><input type="checkbox" checked={!!a.enSistema} onChange={(e) => setAviso(a.id, { enSistema: e.target.checked })} />Mostrar también dentro del sistema</label>
                <span className="grow" />
                <Btn size="sm" variant="ghost" icon={ArrowUp} disabled={i === 0} onClick={() => mover(i, -1)} aria-label="Subir" />
                <Btn size="sm" variant="ghost" icon={ArrowDown} disabled={i === p.avisos.length - 1} onClick={() => mover(i, 1)} aria-label="Bajar" />
                <Btn size="sm" variant="ghost" icon={Trash2} onClick={() => setP({ ...p, avisos: p.avisos.filter((x) => x.id !== a.id) })}>Borrar</Btn>
              </div>
              {(a.titulo || a.texto) && <Aviso a={a} />}
            </div>
          ))}
        </div>
        <Pie onGuardar={guardar} />
      </Card>
      {ver && (
        <Modal title="Vista previa de la pantalla de ingreso" size="lg" onClose={() => setVer(false)}>
          <div className="ingreso-preview">
            <div className="ingreso">
              <PortadaHero portada={p} branding={branding} empresa={empresa} />
              <main className="ingreso-panel">
                <div className="ingreso-avisos">{p.avisos.filter((a) => a.activo !== false && (a.titulo || a.texto)).map((a) => <Aviso key={a.id} a={a} />)}</div>
                <div className="ingreso-caja"><h2>Ingresar</h2><p className="sub">Con tu email y contraseña.</p><div className="stack"><Field label="Email"><Input disabled /></Field><Field label="Contraseña"><Input disabled /></Field><button className="btn primary" disabled>Ingresar</button></div></div>
              </main>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

// ---------------- Moneda ----------------
function Moneda() {
  const { empresa, guardarEmpresa } = useApp()
  const guardarCat = useCatalogo()
  const toast = useToast()
  const [m, setM] = useState({ moneda: empresa.moneda, decimales: empresa.decimales ?? 0, ivaDefecto: empresa.ivaDefecto ?? 21, validezCotizacion: empresa.validezCotizacion ?? 15 })
  const [cv, setCv] = useState([...CONDICIONES_VENTA])
  return (
    <div className="stack">
      <Card>
        <CardHead title="Moneda e impuestos" />
        <div className="card-pad grid g2">
          <Field label="Moneda del sistema"><Select value={m.moneda} onChange={(e) => setM({ ...m, moneda: e.target.value })} options={[{ value: 'ARS', label: 'Peso argentino (ARS)' }, { value: 'USD', label: 'Dólar (USD)' }, { value: 'BRL', label: 'Real (BRL)' }, { value: 'UYU', label: 'Peso uruguayo (UYU)' }, { value: 'CLP', label: 'Peso chileno (CLP)' }]} /></Field>
          <Field label="Decimales en montos"><Select value={m.decimales} onChange={(e) => setM({ ...m, decimales: Number(e.target.value) })} options={[{ value: 0, label: 'Sin decimales' }, { value: 2, label: '2 decimales' }]} /></Field>
          <Field label="Alícuota de IVA por defecto"><Select value={m.ivaDefecto} onChange={(e) => setM({ ...m, ivaDefecto: Number(e.target.value) })} options={ALICUOTAS.map((a) => ({ value: a.v, label: a.l }))} /></Field>
          <Field label="Validez de las cotizaciones (días)"><Input type="number" min="1" value={m.validezCotizacion} onChange={(e) => setM({ ...m, validezCotizacion: Number(e.target.value) })} /></Field>
        </div>
        <Pie onGuardar={() => { if (!(Number(m.validezCotizacion) >= 1)) return toast('La validez de las cotizaciones tiene que ser de al menos 1 día.', 'error'); guardarEmpresa(m); toast('Guardado.') }} />
      </Card>
      <Card>
        <CardHead title="Condiciones de venta" sub="Se eligen en comprobantes y cotizaciones." />
        <div className="card-pad"><EditorLista items={cv} onChange={setCv} placeholder="Ej.: 30 días fecha factura" /></div>
        <Pie onGuardar={() => { guardarCat({ condicionesVenta: cv }, 'Cambio de condiciones de venta'); toast('Guardado.') }} />
      </Card>
    </div>
  )
}

// ---------------- Editor de listas simples ----------------
function EditorLista({ items, onChange, placeholder, usos }) {
  const [nuevo, setNuevo] = useState('')
  const agregar = () => { const v = nuevo.trim(); if (!v || items.includes(v)) return; onChange([...items, v]); setNuevo('') }
  const mover = (i, d) => { const l = [...items]; const j = i + d; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; onChange(l) }
  return (
    <div className="stack" style={{ gap: 6 }}>
      {items.map((it, i) => (
        <div key={i} className="lista-fila">
          <Input value={it} onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))} />
          {usos && <span className="muted small" style={{ whiteSpace: 'nowrap' }}>{usos(it)} en uso</span>}
          <Btn size="sm" variant="ghost" icon={ArrowUp} onClick={() => mover(i, -1)} aria-label="Subir" />
          <Btn size="sm" variant="ghost" icon={ArrowDown} onClick={() => mover(i, 1)} aria-label="Bajar" />
          <Btn size="sm" variant="ghost" icon={Trash2} onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label="Quitar" />
        </div>
      ))}
      <div className="lista-fila">
        <Input value={nuevo} onChange={(e) => setNuevo(e.target.value)} placeholder={placeholder || 'Nuevo…'} onKeyDown={(e) => e.key === 'Enter' && agregar()} />
        <Btn icon={Plus} onClick={agregar} disabled={!nuevo.trim()}>Agregar</Btn>
      </div>
    </div>
  )
}

function ListaSimple({ clave, titulo, desc, actual, coleccion, campo }) {
  const { data, update } = useApp()
  const guardarCat = useCatalogo()
  const toast = useToast()
  const [items, setItems] = useState([...actual])
  const usos = (v) => data[coleccion].filter((r) => r[campo] === v).length
  const guardar = () => {
    const limpios = items.map((x) => x.trim()).filter(Boolean)
    // si se renombró algo en el mismo lugar, se actualizan los registros que lo usaban
    actual.forEach((viejo, i) => {
      const nuevo = limpios[i]
      if (nuevo && nuevo !== viejo && !actual.includes(nuevo) && items.length === actual.length) data[coleccion].filter((r) => r[campo] === viejo).forEach((r) => update(coleccion, r.id, { [campo]: nuevo }))
    })
    guardarCat({ [clave]: limpios }, `Cambio de ${titulo.toLowerCase()}`)
    toast(`${titulo} guardados.`)
  }
  return (
    <Card>
      <CardHead title={titulo} sub={desc} />
      <div className="card-pad"><EditorLista items={items} onChange={setItems} usos={usos} /></div>
      <Pie onGuardar={guardar}><span className="muted small">Si renombrás uno, los registros que lo usan se actualizan. Quitar uno no borra datos: los registros conservan su valor.</span></Pie>
    </Card>
  )
}

// ---------------- Categorías ----------------
function Categorias() {
  const { data, update } = useApp()
  const guardarCat = useCatalogo()
  const toast = useToast()
  const [cats, setCats] = useState(clon(CATEGORIAS))
  const set = (i, p) => setCats(cats.map((c, j) => (j === i ? { ...c, ...p } : c)))
  const guardar = () => {
    const err = cats.find((c) => !c.nombre.trim() || !c.sigla.trim())
    if (err) return toast('Cada categoría necesita nombre y sigla.', 'error')
    CATEGORIAS.forEach((vieja, i) => { const n = cats[i]; if (n && n._orig === vieja.nombre && n.nombre !== vieja.nombre) data.materiales.filter((m) => m.categoria === vieja.nombre).forEach((m) => update('materiales', m.id, { categoria: n.nombre })) })
    guardarCat({ categorias: cats.map(({ _orig, ...c }) => ({ ...c, nombre: c.nombre.trim(), sigla: c.sigla.trim().toUpperCase() })) }, 'Cambio de categorías')
    toast('Categorías guardadas.')
  }
  return (
    <Card>
      <CardHead title="Categorías de materiales" sub="Líneas de servicio. La sigla arma el código del material (EL-0001).">
        <Btn size="sm" icon={Plus} onClick={() => setCats([...cats, { nombre: '', sigla: '', color: '#257de0', subcategorias: [], minimo: '' }])}>Agregar categoría</Btn>
      </CardHead>
      <div className="card-pad stack">
        {cats.map((c, i) => (
          <div key={i} className="cat-fila">
            <div className="grid" style={{ gridTemplateColumns: 'minmax(0,2fr) 90px 70px auto', gap: 8, alignItems: 'end' }}>
              <Field label="Nombre"><Input value={c.nombre} onChange={(e) => set(i, { nombre: e.target.value, _orig: c._orig ?? CATEGORIAS[i]?.nombre })} /></Field>
              <Field label="Sigla"><Input value={c.sigla} maxLength={4} onChange={(e) => set(i, { sigla: e.target.value })} /></Field>
              <Field label="Color"><input type="color" className="swatch-input" style={{ width: '100%' }} value={c.color} onChange={(e) => set(i, { color: e.target.value })} /></Field>
              <Btn variant="ghost" icon={Trash2} disabled={data.materiales.some((m) => m.categoria === c.nombre)} title={data.materiales.some((m) => m.categoria === c.nombre) ? 'Tiene materiales' : 'Quitar'} onClick={() => setCats(cats.filter((_, j) => j !== i))} />
            </div>
            <Field label="Subcategorías"><Chips items={c.subcategorias || []} onChange={(s) => set(i, { subcategorias: s })} /></Field>
            <div className="muted small">{data.materiales.filter((m) => m.categoria === c.nombre).length} materiales</div>
          </div>
        ))}
      </div>
      <Pie onGuardar={guardar} />
    </Card>
  )
}

function Chips({ items, onChange }) {
  const [v, setV] = useState('')
  const add = () => { const x = v.trim(); if (x && !items.includes(x)) onChange([...items, x]); setV('') }
  return (
    <div className="chips">
      {items.map((s) => <span key={s} className="chip">{s}<button onClick={() => onChange(items.filter((x) => x !== s))} aria-label={`Quitar ${s}`}>×</button></span>)}
      <input className="chip-input" value={v} onChange={(e) => setV(e.target.value)} placeholder="Agregar y Enter" onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add() } }} onBlur={add} />
    </div>
  )
}

// ---------------- Estados ----------------
function Estados() {
  const guardarCat = useCatalogo()
  const toast = useToast()
  const [ent, setEnt] = useState('servicio')
  const [est, setEst] = useState(clon(ESTADOS))
  const lista = est[ent]
  const set = (l) => setEst({ ...est, [ent]: l })
  const mover = (i, d) => { const l = [...lista]; const j = i + d; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; set(l) }
  return (
    <Card>
      <CardHead title="Estados" sub="Agregá estados intermedios, cambiá el color o el orden. Los estados con candado tienen lógica en el sistema y no se pueden quitar ni renombrar." />
      <div className="card-pad">
        <div className="tabs">{ENTIDADES.map(([k, l]) => <button key={k} className={ent === k ? 'on' : ''} onClick={() => setEnt(k)}>{l}</button>)}</div>
        <div className="stack" style={{ gap: 6 }}>
          {lista.map((e, i) => (
            <div key={i} className="lista-fila">
              {e.sistema ? <span className="estado-fijo"><Lock size={13} /> {e.nombre}</span> : <Input value={e.nombre} onChange={(x) => set(lista.map((y, j) => (j === i ? { ...y, nombre: x.target.value } : y)))} />}
              <Select value={e.tono} onChange={(x) => set(lista.map((y, j) => (j === i ? { ...y, tono: x.target.value } : y)))} options={TONOS} style={{ width: 130 }} />
              <Badge tone={e.tono}>{e.nombre || '—'}</Badge>
              <span className="grow" />
              <Btn size="sm" variant="ghost" icon={ArrowUp} onClick={() => mover(i, -1)} aria-label="Subir" />
              <Btn size="sm" variant="ghost" icon={ArrowDown} onClick={() => mover(i, 1)} aria-label="Bajar" />
              <Btn size="sm" variant="ghost" icon={Trash2} disabled={e.sistema} onClick={() => set(lista.filter((_, j) => j !== i))} aria-label="Quitar" />
            </div>
          ))}
          <div><Btn size="sm" icon={Plus} onClick={() => set([...lista.slice(0, -2), { nombre: 'Nuevo estado', tono: 'info', sistema: false }, ...lista.slice(-2)])}>Agregar estado</Btn></div>
        </div>
      </div>
      <Pie onGuardar={() => { const out = {}; for (const [k, l] of Object.entries(est)) out[k] = l.filter((e) => e.nombre.trim()).map(({ nombre, tono }) => ({ nombre: nombre.trim(), tono })); guardarCat({ estados: out }, 'Cambio de estados'); toast('Estados guardados.') }} />
    </Card>
  )
}

// ---------------- Stock mínimo ----------------
function Stock() {
  const { empresa, guardarEmpresa, guardarConfig, data } = useApp()
  const guardarCat = useCatalogo()
  const toast = useToast()
  const [def, setDef] = useState(empresa.stockMinimoDefault ?? 5)
  const [umbral, setUmbral] = useState(NOTIF.umbralAtencion)
  const [cats, setCats] = useState(clon(CATEGORIAS))
  const notif = quitarMeta(data.config.find((c) => c.id === 'notificaciones'))
  return (
    <Card>
      <CardHead title="Stock mínimo" sub="Cuándo un material pasa a «Atención», «Crítico» o «Agotado»." />
      <div className="card-pad stack">
        <div className="grid g2">
          <Field label="Mínimo por defecto para materiales nuevos"><Input type="number" value={def} onChange={(e) => setDef(e.target.value)} /></Field>
          <Field label="Avisar «Atención» cuando el disponible esté hasta…" hint={`Ej.: con mínimo 10 y ${umbral}%, avisa desde ${Math.round(10 * (1 + umbral / 100))} unidades.`}><div className="row" style={{ flexWrap: 'nowrap' }}><Input type="number" value={umbral} onChange={(e) => setUmbral(Number(e.target.value))} /><span className="muted">% sobre el mínimo</span></div></Field>
        </div>
        <div>
          <b>Mínimo por categoría</b>
          <div className="muted small" style={{ marginBottom: 8 }}>Se propone al crear un material de esa categoría. Vacío = usa el mínimo por defecto.</div>
          <div className="grid g2">{cats.map((c, i) => <Field key={c.nombre} label={c.nombre}><Input type="number" value={c.minimo ?? ''} onChange={(e) => setCats(cats.map((x, j) => (j === i ? { ...x, minimo: e.target.value } : x)))} /></Field>)}</div>
        </div>
      </div>
      <Pie onGuardar={() => { if (Number(def) < 0 || Number(umbral) < 0 || cats.some((c) => c.minimo !== '' && c.minimo != null && Number(c.minimo) < 0)) return toast('Los mínimos y el porcentaje no pueden ser negativos.', 'error'); guardarEmpresa({ stockMinimoDefault: Number(def) || 0 }); guardarConfig('notificaciones', { ...NOTIF_DEFAULT, ...notif, umbralAtencion: Number(umbral) || 0 }); guardarCat({ categorias: cats }, 'Cambio de stock mínimo'); toast('Guardado.') }} />
    </Card>
  )
}

// ---------------- Reglas ----------------
function Reglas() {
  const { guardarConfig, empresa } = useApp()
  const toast = useToast()
  const [r, setR] = useState({ ...REGLAS_DEFAULT, ...REGLAS })
  const sw = (k, l, hint) => (
    <label className="regla"><input type="checkbox" checked={!!r[k]} onChange={(e) => setR({ ...r, [k]: e.target.checked })} /><span><b>{l}</b>{hint && <small>{hint}</small>}</span></label>
  )
  return (
    <Card>
      <CardHead title="Reglas de aprobación" sub="Quién aprueba se define en Roles y permisos («Aprobar, rechazar y entregar pedidos de materiales»)." />
      <div className="card-pad stack">
        <div className="nav-title" style={{ padding: 0 }}>Pedidos de materiales</div>
        <Field label={`Aprobar solos los pedidos de hasta (${empresa.moneda})`} hint="0 = siempre los aprueba una persona."><Input type="number" value={r.autoAprobarHasta} onChange={(e) => setR({ ...r, autoAprobarHasta: Number(e.target.value) })} style={{ maxWidth: 220 }} /></Field>
        {sw('entregaRequiereAprobacion', 'No entregar materiales sin aprobación previa', 'Sin esto, quien aprueba puede entregar directamente un pedido pendiente.')}
        {sw('permitirSalidaSinStock', 'Permitir salidas aunque el sistema no tenga stock', 'Útil si el stock todavía no está bien cargado. Deja el stock en negativo.')}
        <div className="nav-title" style={{ padding: '8px 0 0' }}>Servicios</div>
        {sw('firmaObligatoria', 'La firma del cliente es obligatoria para finalizar')}
        <Field label="Fotos mínimas para finalizar"><Input type="number" min="0" value={r.fotosMinimas} onChange={(e) => setR({ ...r, fotosMinimas: Number(e.target.value) })} style={{ maxWidth: 120 }} /></Field>
        <div className="nav-title" style={{ padding: '8px 0 0' }}>Contratos</div>
        {sw('documentosVencenSolos', 'Marcar como vencidos los documentos sin firmar después de su vigencia')}
        <div className="nav-title" style={{ padding: '8px 0 0' }}>Fichaje</div>
        <Field label="Horas por jornada" hint="Para calcular horas extra y faltantes. 0 = no calcular."><Input type="number" min="0" step="0.5" value={r.jornadaHoras} onChange={(e) => setR({ ...r, jornadaHoras: Number(e.target.value) })} style={{ maxWidth: 120 }} /></Field>
        {sw('fichajeUbicacionObligatoria', 'La ubicación es obligatoria para fichar', 'Sin esto, se guarda la ubicación solo si la persona la permite.')}
        {sw('fichajeFotoObligatoria', 'Pedir una foto al fichar', 'La persona se saca una foto con el celular en cada marca.')}
        <div className="row" style={{ gap: 14 }}>
          <Field label="Tolerancia de llegada tarde (minutos)" hint="Minutos acumulados en el período sin generar aviso. 0 = sin tolerancia."><Input type="number" min="0" value={r.toleranciaLlegada} onChange={(e) => setR({ ...r, toleranciaLlegada: Number(e.target.value) })} style={{ maxWidth: 160 }} /></Field>
          <Field label="Período de acumulación"><Select value={r.toleranciaPeriodo} onChange={(e) => setR({ ...r, toleranciaPeriodo: e.target.value })} options={PERIODOS_TOLERANCIA} style={{ maxWidth: 160 }} /></Field>
        </div>
      </div>
      <Pie onGuardar={() => {
        if (Number(r.autoAprobarHasta) < 0) return toast('El monto de aprobación automática no puede ser negativo.', 'error')
        if (!(Number(r.fotosMinimas) >= 0) || !Number.isInteger(Number(r.fotosMinimas))) return toast('Las fotos mínimas tienen que ser un número entero desde 0.', 'error')
        if (!(Number(r.jornadaHoras) >= 0 && Number(r.jornadaHoras) <= 24)) return toast('Las horas por jornada van de 0 a 24.', 'error')
        if (Number(r.toleranciaLlegada) < 0) return toast('La tolerancia de llegada no puede ser negativa.', 'error')
        guardarConfig('reglas', r, 'Cambio de reglas de aprobación'); toast('Reglas guardadas.')
      }} />
    </Card>
  )
}

// ---------------- Notificaciones ----------------
function Notificaciones() {
  const { guardarConfig } = useApp()
  const toast = useToast()
  const [n, setN] = useState({ ...NOTIF_DEFAULT, ...NOTIF })
  const sw = (k, l, hint) => <label className="regla"><input type="checkbox" checked={!!n[k]} onChange={(e) => setN({ ...n, [k]: e.target.checked })} /><span><b>{l}</b>{hint && <small>{hint}</small>}</span></label>
  return (
    <Card>
      <CardHead title="Notificaciones y alertas" sub="Qué avisos aparecen en la campana y en Alertas." />
      <div className="card-pad stack">
        {sw('stockBajo', 'Stock bajo el mínimo', 'Materiales críticos o agotados.')}
        {sw('prestamosVencidos', 'Préstamos de herramientas vencidos o por vencer')}
        {n.prestamosVencidos && <Field label="Avisar con anticipación (días)"><Input type="number" min="0" value={n.diasAvisoPrestamo} onChange={(e) => setN({ ...n, diasAvisoPrestamo: Number(e.target.value) })} style={{ maxWidth: 120 }} /></Field>}
        {sw('solicitudesPendientes', 'Pedidos de materiales esperando aprobación', 'Solo para quien puede aprobarlos.')}
        {sw('firmasPendientes', 'Contratos pendientes de firma')}
        {sw('proyectosAtrasados', 'Proyectos que pasaron su fecha de fin prevista')}
        {sw('serviciosSinAsignar', 'Servicios sin técnico asignado')}
      </div>
      <Pie onGuardar={() => { if (Number(n.diasAvisoPrestamo) < 0) return toast('Los días de anticipación no pueden ser negativos.', 'error'); guardarConfig('notificaciones', n, 'Cambio de notificaciones'); toast('Notificaciones guardadas.') }} />
    </Card>
  )
}

// ---------------- Roles y permisos ----------------
function Permisos() {
  const { data, guardarConfig } = useApp()
  const guardarCat = useCatalogo()
  const toast = useToast()
  const [roles, setRoles] = useState(clon(ROLES_INFO))
  const [perm, setPerm] = useState(clon(PERMISOS_ROL))
  const [nuevo, setNuevo] = useState(null)
  const editables = roles.filter((r) => r.nombre !== 'Administrador')
  const tiene = (rol, p) => (perm[rol] || []).includes(p)
  const toggle = (rol, p) => setPerm({ ...perm, [rol]: tiene(rol, p) ? perm[rol].filter((x) => x !== p) : [...(perm[rol] || []), p] })
  const usuariosCon = (rol) => data.usuarios.filter((u) => u.rol === rol).length
  const guardar = () => {
    guardarCat({ roles: roles.map(({ nombre, desc }) => ({ nombre, desc })) }, 'Cambio de roles')
    guardarConfig('permisos', Object.fromEntries(editables.map((r) => [r.nombre, perm[r.nombre] || []])), 'Cambio de permisos')
    toast('Roles y permisos guardados.')
  }
  return (
    <div className="stack">
      <Card>
        <CardHead title="Roles" sub="El Administrador siempre tiene acceso total.">
          <Btn size="sm" icon={Plus} onClick={() => setNuevo({ nombre: '', desc: '', base: 'Técnico' })}>Nuevo rol</Btn>
        </CardHead>
        <div className="card-pad stack" style={{ gap: 8 }}>
          {roles.map((r, i) => (
            <div key={r.nombre} className="lista-fila">
              <b style={{ minWidth: 190 }}>{r.nombre === 'Administrador' && <Lock size={13} />} {r.nombre}</b>
              <Input value={r.desc || ''} disabled={r.nombre === 'Administrador'} onChange={(e) => setRoles(roles.map((x, j) => (j === i ? { ...x, desc: e.target.value } : x)))} placeholder="Descripción" />
              <span className="muted small" style={{ whiteSpace: 'nowrap' }}>{usuariosCon(r.nombre)} usuarios</span>
              <Btn size="sm" variant="ghost" icon={Trash2} disabled={r.nombre === 'Administrador' || usuariosCon(r.nombre) > 0} title={usuariosCon(r.nombre) ? 'Tiene usuarios asignados' : 'Quitar'} onClick={() => setRoles(roles.filter((_, j) => j !== i))} />
            </div>
          ))}
        </div>
      </Card>
      <Card>
        <CardHead title="Permisos por rol" sub="Marcá qué puede hacer cada rol. Los cambios aplican al instante para todos." />
        <div className="table-wrap">
          <table className="table permisos">
            <thead><tr><th>Permiso</th>{editables.map((r) => <th key={r.nombre} className="center">{r.nombre}</th>)}</tr></thead>
            <tbody>
              {PERMISOS.map((g) => [
                <tr key={g.grupo} className="grupo"><td colSpan={editables.length + 1}>{g.grupo}</td></tr>,
                ...g.items.map(([k, l, hint]) => (
                  <tr key={k}>
                    <td><div>{l}</div>{hint && <div className="small muted">{hint}</div>}</td>
                    {editables.map((r) => <td key={r.nombre} className="center"><input type="checkbox" className="perm-check" checked={tiene(r.nombre, k)} onChange={() => toggle(r.nombre, k)} aria-label={`${r.nombre}: ${l}`} /></td>)}
                  </tr>
                )),
              ])}
            </tbody>
          </table>
        </div>
        <Pie onGuardar={guardar} />
      </Card>
      {nuevo && (
        <Modal title="Nuevo rol" onClose={() => setNuevo(null)} footer={<><Btn onClick={() => setNuevo(null)}>Cancelar</Btn><Btn variant="primary" disabled={!nuevo.nombre.trim() || roles.some((r) => r.nombre.toLowerCase() === nuevo.nombre.trim().toLowerCase())} onClick={() => { const n = nuevo.nombre.trim(); setRoles([...roles, { nombre: n, desc: nuevo.desc }]); setPerm({ ...perm, [n]: nuevo.base === 'Administrador' ? [...TODOS_PERMISOS] : [...(perm[nuevo.base] || [])] }); setNuevo(null) }}>Crear</Btn></>}>
          <div className="stack">
            <Field label="Nombre del rol" req><Input value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} placeholder="Ej.: Supervisor de obra" autoFocus /></Field>
            <Field label="Descripción"><Input value={nuevo.desc} onChange={(e) => setNuevo({ ...nuevo, desc: e.target.value })} /></Field>
            <Field label="Copiar permisos de" hint="Después los ajustás en la tabla."><Select value={nuevo.base} onChange={(e) => setNuevo({ ...nuevo, base: e.target.value })} options={roles.map((r) => r.nombre)} /></Field>
            <div className="muted small">Recordá tocar «Guardar cambios» debajo de la tabla de permisos.</div>
          </div>
        </Modal>
      )}
    </div>
  )
}

// ---------------- Respaldo ----------------
function Respaldo() {
  const { data, modo, importarLocal, auditar } = useApp()
  const toast = useToast()
  const file = useRef(null)
  const [importando, setImportando] = useState(null)
  const backup = () => {
    const out = { exportado: new Date().toISOString(), version: 2 }
    for (const c of COLECCIONES) out[c] = data[c]
    if (modo === 'local') out.usuarios = data.usuarios
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(out)], { type: 'application/json' }))
    a.download = `sieler-respaldo-${hoy()}.json`
    a.click()
    auditar('Descarga de respaldo', 'sistema')
  }
  const leer = (e) => { const fl = e.target.files[0]; e.target.value = ''; if (fl) fl.text().then((t) => { try { setImportando(JSON.parse(t)) } catch { toast('El archivo no es un respaldo válido.', 'error') } }) }
  return (
    <Card>
      <CardHead title="Respaldo de datos" sub={modo === 'nube' ? 'Los datos están en Supabase. Igual conviene descargar un respaldo cada tanto.' : 'En modo local los datos viven solo en este navegador: descargá respaldos seguido.'} />
      <div className="card-pad row">
        <Btn icon={Download} onClick={backup}>Descargar respaldo</Btn>
        <Btn icon={Upload} onClick={() => file.current.click()}>{modo === 'nube' ? 'Subir respaldo a la nube' : 'Restaurar respaldo'}</Btn>
        <input ref={file} type="file" accept="application/json" hidden onChange={leer} />
      </div>
      <div className="card-pad muted small" style={{ paddingTop: 0 }}>Modo de datos: <b>{modo === 'nube' ? 'nube (Supabase)' : 'local (este navegador)'}</b> · versión 2.1 · {fmtDate(hoy())}</div>
      {importando && <Modal title="Importar respaldo" onClose={() => setImportando(null)} footer={<><Btn onClick={() => setImportando(null)}>Cancelar</Btn><Btn variant="primary" onClick={async () => { try { await importarLocal(importando); toast('Respaldo importado.') } catch (e) { toast('Error: ' + e.message, 'error') } setImportando(null) }}>Importar</Btn></>}>
        <p style={{ marginTop: 0 }}>{modo === 'nube' ? 'Se suben a la nube todos los registros del archivo (los que tengan el mismo id se reemplazan).' : 'Se reemplazan TODOS los datos de este navegador por los del archivo.'}</p>
        <div className="small muted">{COLECCIONES.filter((c) => importando[c]?.length).map((c) => `${c}: ${importando[c].length}`).join(' · ')}</div>
      </Modal>}
    </Card>
  )
}
