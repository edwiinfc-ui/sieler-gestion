import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useApp } from '../lib/store'
import { useTheme } from '../lib/theme'
import { BRANDING_DEFAULT, LOGO_SIELER, PORTADA_DEFAULT, TIPOS_AVISO, avisosVigentes } from '../lib/catalogs'
import { hoy } from '../lib/utils'
import { Btn, Field, Input } from '../components/ui'
import { iniciales } from '../components/Layout'
import { Moon, Sun, Contrast, ALargeSmall, Info, AlertTriangle, AlertOctagon, CheckCircle2, MapPin, Phone, Mail } from 'lucide-react'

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

// Trazos decorativos (inspirados en el sitio: líneas azules redondeadas sobre fondo oscuro)
function Lineas() {
  return (
    <svg className="lineas" viewBox="0 0 800 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g fill="none" strokeWidth="2">
        <rect x="560" y="-120" width="150" height="520" rx="75" stroke="#009cde" opacity=".55" />
        <rect x="620" y="300" width="130" height="700" rx="65" stroke="#2ea3f2" opacity=".35" />
        <rect x="430" y="520" width="110" height="480" rx="55" stroke="#009cde" opacity=".3" />
        <path d="M120 -10 V120 a55 55 0 0 0 110 0 V-10" stroke="#ffffff" strokeDasharray="2 7" opacity=".45" />
        <circle cx="700" cy="610" r="9" stroke="#2ea3f2" opacity=".8" />
      </g>
      <rect x="548" y="208" width="18" height="18" fill="#009cde" />
      <rect x="380" y="90" width="9" height="9" fill="#2ea3f2" opacity=".7" />
    </svg>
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
      <Lineas />
      <header className="ingreso-top">
        {branding.logo === LOGO_SIELER ? <LogoCompleto branding={branding} />
          : branding.logo && logoOk ? <img src={branding.logo} alt={branding.nombre} onError={() => setLogoOk(false)} /> : <span className="sin-logo">{branding.nombre}</span>}
      </header>
      <div className="ingreso-cuerpo">
        <div className="tri" aria-hidden="true" />
        {portada.antetitulo && <div className="ingreso-ante">{portada.antetitulo}</div>}
        {portada.titulo && <h1>{portada.titulo}</h1>}
        {portada.texto && <p style={{ whiteSpace: 'pre-line' }}>{portada.texto}</p>}
        {portada.mostrarServicios && portada.servicios?.length > 0 && <ul className="ingreso-servicios">{portada.servicios.map((x) => <li key={x}>{x}</li>)}</ul>}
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
  return <div className="login"><div className="muted">{texto}</div></div>
}
