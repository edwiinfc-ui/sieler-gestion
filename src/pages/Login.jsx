import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useApp } from '../lib/store'
import { useTheme } from '../lib/theme'
import { BRANDING_DEFAULT, LOGO_SIELER, PORTADA_DEFAULT, TIPOS_AVISO, avisosVigentes } from '../lib/catalogs'
import { hoy } from '../lib/utils'
import { Btn, Field, Input } from '../components/ui'
import { iniciales } from '../components/Layout'
import { PantallaMarca } from '../components/Intro'
import { Moon, Sun, Contrast, ALargeSmall, Info, AlertTriangle, AlertOctagon, CheckCircle2, MapPin, Phone, Mail, Zap, Snowflake, ShieldCheck, SunMedium, Wrench } from 'lucide-react'

export const ICONO_AVISO = { info: Info, importante: AlertTriangle, urgente: AlertOctagon, ok: CheckCircle2 }
export const tonoAviso = (t) => TIPOS_AVISO.find((x) => x.value === t)?.tono || 'info'

// Portada y marca: en modo local salen de la configuración; en la nube se leen sin sesión
// (la política registros_portada permite leer solo esos dos registros).
function usePortada() {
  const { data, modo } = useApp()
  const local = (id) => { const c = data.config.find((x) => x.id === id); if (!c) return {}; const { id: _, creadoEn, creadoPor, actualizadoEn, ...r } = c; return r }
  const [nube, setNube] = useState(null)
  useEffect(() => {
    if (modo === 'local' || !supabase) return
    supabase.from('registros').select('id,data').in('id', ['portada', 'branding']).eq('coleccion', 'config').then(({ data: filas }) => {
      const o = {}
      for (const f of filas || []) o[f.id] = f.data
      setNube(o)
    })
  }, [modo])
  const src = modo === 'local' ? { portada: local('portada'), branding: local('branding') } : nube || {}
  const branding = { ...BRANDING_DEFAULT, ...(src.branding || {}) }
  const portada = { ...PORTADA_DEFAULT, ...(src.portada || {}) }
  useEffect(() => {
    const r = document.documentElement.style
    if (branding.color) r.setProperty('--marca', branding.color)
    if (branding.acento) r.setProperty('--acento', branding.acento)
  }, [branding.color, branding.acento])
  return { portada, branding }
}

// Fondo animado: trazas de circuito con pulsos de energía que recorren las líneas,
// nodos que laten y las formas redondeadas del sitio que se dibujan al entrar.
const TRAZAS = [
  'M -20 170 H 210 q 20 0 20 20 V 320 q 0 20 20 20 H 520',
  'M 820 110 H 650 q -20 0 -20 20 V 410 q 0 20 -20 20 H 470',
  'M 90 940 V 770 q 0 -20 20 -20 H 350 q 20 0 20 -20 V 610',
  'M 820 690 H 710 q -20 0 -20 -20 V 560',
  'M 300 -20 V 80 q 0 20 20 20 H 460',
  'M -20 520 H 120 q 20 0 20 20 V 640',
]
const NODOS = [[520, 340], [470, 430], [370, 610], [690, 560], [460, 100], [140, 640]]
function Circuito() {
  return (
    <svg className="lineas" viewBox="0 0 800 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <filter id="brillo" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.5" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      </defs>
      <g fill="none" strokeLinecap="round">
        <rect className="dibujo" pathLength="1" x="560" y="-120" width="150" height="520" rx="75" stroke="#009cde" strokeWidth="2" opacity=".45" />
        <rect className="dibujo d2" pathLength="1" x="620" y="300" width="130" height="700" rx="65" stroke="#2ea3f2" strokeWidth="2" opacity=".3" />
        <path className="dibujo d3" pathLength="1" d="M120 -10 V120 a55 55 0 0 0 110 0 V-10" stroke="#ffffff" strokeWidth="2" strokeDasharray="2 7" opacity=".35" />
        {TRAZAS.map((d, i) => <path key={'t' + i} d={d} stroke="#1c88c7" strokeWidth="1.5" opacity=".35" />)}
        {TRAZAS.map((d, i) => <path key={'p' + i} className="pulso" style={{ animationDelay: `${i * 0.9}s`, animationDuration: `${3.6 + (i % 3) * 0.8}s` }} pathLength="1000" d={d} stroke="#5fd0ff" strokeWidth="2.5" filter="url(#brillo)" />)}
      </g>
      {NODOS.map(([x, y], i) => (
        <g key={'n' + i}>
          <circle className="nodo-halo" style={{ animationDelay: `${i * 0.5}s` }} cx={x} cy={y} r="9" fill="none" stroke="#2ea3f2" strokeWidth="1.5" />
          <rect x={x - 4} y={y - 4} width="8" height="8" fill="#009cde" />
        </g>
      ))}
    </svg>
  )
}

const ICONOS_SERVICIO = [[/el[eé]ctric|tablero|cable/i, Zap], [/clima|aire|fr[ií]o|split/i, Snowflake], [/segur|cctv|alarma|acceso/i, ShieldCheck], [/energ|solar|renovable/i, SunMedium]]
const iconoServicio = (t) => (ICONOS_SERVICIO.find(([r]) => r.test(t)) || [null, Wrench])[1]

// Servicios que van rotando, con su ícono
function Rotador({ items }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    if (!items?.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setInterval(() => setI((x) => (x + 1) % items.length), 2600)
    return () => clearInterval(t)
  }, [items?.length])
  if (!items?.length) return null
  const txt = items[i % items.length]
  const I = iconoServicio(txt)
  return (
    <div className="rotador" aria-live="off">
      <span className="rot-ico" key={'i' + i}><I /></span>
      <span className="rot-txt" key={'t' + i}>{txt}</span>
      <span className="rot-barra" key={'b' + i} />
    </div>
  )
}

export function Aviso({ a }) {
  const I = ICONO_AVISO[a.tipo] || Info
  return (
    <div className={`aviso t-${tonoAviso(a.tipo)}`} role={a.tipo === 'urgente' ? 'alert' : 'note'}>
      <I aria-hidden="true" />
      <div>{a.titulo && <b>{a.titulo}</b>}{a.texto && <span style={{ whiteSpace: 'pre-line' }}>{a.texto}</span>}</div>
    </div>
  )
}

export function OpcionesAcceso({ conTema = true }) {
  const { oscuro, setPref, contraste, setContraste, textoGrande, setTextoGrande } = useTheme()
  return (
    <div className="acces" role="group" aria-label="Accesibilidad">
      {conTema && <Btn size="sm" icon={oscuro ? Sun : Moon} onClick={() => setPref(oscuro ? 'claro' : 'oscuro')}>{oscuro ? 'Tema claro' : 'Tema oscuro'}</Btn>}
      <Btn size="sm" icon={Contrast} aria-pressed={contraste} onClick={() => setContraste(!contraste)}>Alto contraste</Btn>
      <Btn size="sm" icon={ALargeSmall} aria-pressed={textoGrande} onClick={() => setTextoGrande(!textoGrande)}>Texto grande</Btn>
    </div>
  )
}

// Logo completo de Sieler: símbolo arriba y nombre debajo, como en el sitio
export function LogoCompleto({ branding }) {
  return (
    <div className="logo-completo" role="img" aria-label={`${branding.nombre} ${branding.subtitulo || ''}`}>
      <img src={LOGO_SIELER} alt="" />
      <b>{(branding.nombre || '').toUpperCase()}</b>
      {branding.subtitulo && <small>{branding.subtitulo.toUpperCase()}</small>}
    </div>
  )
}

export function PortadaHero({ portada, branding, empresa }) {
  const [logoOk, setLogoOk] = useState(true)
  return (
    <section className="ingreso-hero">
      <div className="hero-brillo" aria-hidden="true" />
      <Circuito />
      <header className="ingreso-top">
        {branding.logo === LOGO_SIELER ? <LogoCompleto branding={branding} />
          : branding.logo && logoOk ? <img src={branding.logo} alt={branding.nombre} onError={() => setLogoOk(false)} /> : <span className="sin-logo">{branding.nombre}</span>}
      </header>
      <div className="ingreso-cuerpo">
        <div className="tri" aria-hidden="true" />
        {portada.antetitulo && <div className="ingreso-ante">{portada.antetitulo}</div>}
        {portada.titulo && <h1>{portada.titulo}</h1>}
        {portada.mostrarServicios && <Rotador items={portada.servicios} />}
        {portada.texto && <p style={{ whiteSpace: 'pre-line' }}>{portada.texto}</p>}
        {portada.mostrarServicios && portada.servicios?.length > 0 && <ul className="ingreso-servicios">{portada.servicios.map((x, k) => { const I = iconoServicio(x); return <li key={x} style={{ animationDelay: `${0.9 + k * 0.12}s` }}><I aria-hidden="true" />{x}</li> })}</ul>}
      </div>
      {portada.mostrarContacto && empresa && (
        <footer className="ingreso-pie">
          {empresa.direccion && <span><MapPin size={13} style={{ verticalAlign: -2 }} /> {empresa.direccion}</span>}
          {empresa.telefono && <span><Phone size={13} style={{ verticalAlign: -2 }} /> {empresa.telefono}</span>}
          {empresa.email && <span><Mail size={13} style={{ verticalAlign: -2 }} /> <a href={`mailto:${empresa.email}`}>{empresa.email}</a></span>}
        </footer>
      )}
    </section>
  )
}

function Marco({ children, sub, desc }) {
  const { empresa } = useApp()
  const { portada, branding } = usePortada()
  const avisos = avisosVigentes(portada, hoy())
  return (
    <div className="ingreso">
      <PortadaHero portada={portada} branding={branding} empresa={empresa} />
      <main className="ingreso-panel">
        <div className="ingreso-opciones"><OpcionesAcceso /></div>
        {avisos.length > 0 && <div className="ingreso-avisos" aria-label="Avisos">{avisos.map((a) => <Aviso key={a.id} a={a} />)}</div>}
        <div className="ingreso-caja">
          <h2>{sub || 'Ingresar'}</h2>
          <p className="sub">{desc || `Sistema de gestión de ${branding.nombre}`}</p>
          {children}
        </div>
      </main>
    </div>
  )
}

export function LoginNube() {
  const [modo, setModo] = useState('entrar') // entrar | registro | recuperar
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [nombre, setNombre] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const enviar = async (e) => {
    e.preventDefault()
    setErr(''); setMsg(''); setBusy(true)
    try {
      if (modo === 'entrar') {
        const { error } = await supabase.auth.signInWithPassword({ email, password: pass })
        if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Email o contraseña incorrectos.' : error.message)
      } else if (modo === 'registro') {
        if (!nombre.trim()) throw new Error('Ingresá tu nombre completo.')
        if (pass.length < 8) throw new Error('La contraseña debe tener al menos 8 caracteres.')
        const { data, error } = await supabase.auth.signUp({ email, password: pass, options: { data: { nombre: nombre.trim() }, emailRedirectTo: location.href.split('#')[0] } })
        if (error) throw error
        if (!data.session) setMsg('Te enviamos un email para confirmar la cuenta. Después, un administrador tiene que habilitar tu acceso.')
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: location.href.split('#')[0] })
        if (error) throw error
        setMsg('Si el email existe, vas a recibir un enlace para crear una nueva contraseña.')
      }
    } catch (x) {
      setErr(x.message)
    }
    setBusy(false)
  }

  return (
    <Marco sub={modo === 'registro' ? 'Crear cuenta' : modo === 'recuperar' ? 'Recuperar contraseña' : 'Ingresar'} desc={modo === 'entrar' ? 'Con tu email y contraseña.' : undefined}>
      <form className="stack" onSubmit={enviar}>
        {modo === 'registro' && <Field label="Nombre completo" req><Input value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="name" /></Field>}
        <Field label="Email" req><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></Field>
        {modo !== 'recuperar' && <Field label="Contraseña" req><Input type="password" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete={modo === 'registro' ? 'new-password' : 'current-password'} required /></Field>}
        {err && <div className="badge t-critical" style={{ whiteSpace: 'normal' }}>{err}</div>}
        {msg && <div className="badge t-good" style={{ whiteSpace: 'normal' }}>{msg}</div>}
        <button className="btn primary" disabled={busy} type="submit">{busy ? 'Un momento…' : modo === 'entrar' ? 'Ingresar' : modo === 'registro' ? 'Crear cuenta' : 'Enviar enlace'}</button>
        <div className="row small" style={{ justifyContent: 'space-between' }}>
          {modo !== 'entrar' ? <a href="#" onClick={(e) => { e.preventDefault(); setModo('entrar') }}>Ya tengo cuenta</a> : <a href="#" onClick={(e) => { e.preventDefault(); setModo('registro') }}>Crear cuenta</a>}
          {modo === 'entrar' && <a href="#" onClick={(e) => { e.preventDefault(); setModo('recuperar') }}>Olvidé mi contraseña</a>}
        </div>
      </form>
    </Marco>
  )
}

export function Pendiente() {
  const { perfil, logout, recargar } = useApp()
  return (
    <Marco sub="Cuenta pendiente">
      <p style={{ marginTop: 0 }}>Hola{perfil?.nombre ? `, ${perfil.nombre}` : ''}. Tu cuenta fue creada pero todavía <b>no está habilitada</b>.</p>
      <p className="muted">Un administrador tiene que activarla y asignarte un rol desde <i>Administración → Usuarios</i>.</p>
      <div className="row"><Btn variant="primary" onClick={recargar}>Ya me habilitaron</Btn><Btn onClick={logout}>Salir</Btn></div>
    </Marco>
  )
}

export function NuevaClave() {
  const { setRecuperando } = useApp()
  const [p, setP] = useState('')
  const [msg, setMsg] = useState('')
  const guardar = async () => {
    const { error } = await supabase.auth.updateUser({ password: p })
    setMsg(error ? error.message : 'Contraseña actualizada. Ya podés usar el sistema.')
    if (!error) setTimeout(() => { setRecuperando(false); location.hash = '#/' }, 1200)
  }
  return (
    <Marco sub="Nueva contraseña">
      <div className="stack">
        <Field label="Nueva contraseña" hint="Mínimo 8 caracteres."><Input type="password" value={p} onChange={(e) => setP(e.target.value)} /></Field>
        {msg && <div className="small">{msg}</div>}
        <Btn variant="primary" disabled={p.length < 8} onClick={guardar}>Guardar</Btn>
      </div>
    </Marco>
  )
}

export function LoginLocal() {
  const { data, loginLocal } = useApp()
  const activos = data.usuarios.filter((u) => u.activo)
  return (
    <Marco sub="Ingresar" desc="Modo local (sin nube)">
      <p className="muted small" style={{ marginTop: 0 }}>Elegí con qué usuario entrar. En este modo no hay contraseñas y los datos quedan solo en este navegador; conectá Supabase para usar login real.</p>
      <div className="stack" style={{ gap: 8 }}>
        {activos.map((u) => (
          <button key={u.id} className="user-btn" style={{ borderRadius: 12, padding: 8, width: '100%' }} onClick={() => loginLocal(u.id)}>
            <span className="avatar">{iniciales(u.nombre)}</span>
            <span className="who" style={{ display: 'block' }}><b>{u.nombre}</b><small>{u.rol}</small></span>
          </button>
        ))}
      </div>
    </Marco>
  )
}

export function Cargando({ texto = 'Cargando datos…' }) {
  const { branding } = useApp()
  return <PantallaMarca nombre={branding?.nombre} subtitulo={branding?.subtitulo} texto={texto} cargando />
}
