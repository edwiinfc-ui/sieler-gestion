import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useApp } from '../lib/store'
import { useTheme } from '../lib/theme'
import { Btn, Card, Field, Input } from '../components/ui'
import { iniciales } from '../components/Layout'
import { Moon, Sun } from 'lucide-react'

function Marco({ children, sub }) {
  const { oscuro, setPref } = useTheme()
  const { branding, empresa } = useApp()
  return (
    <div className="login-split">
      <aside className="login-lado">
        <div className="row">
          <div className="brand-logo" style={{ width: 42, height: 42 }}>{branding.logo ? <img src={branding.logo} alt="" /> : (branding.nombre || 'S')[0]}</div>
          <div><b style={{ color: '#fff', fontFamily: 'var(--f-cond)', fontSize: 20 }}>{branding.nombre}</b><div className="small" style={{ color: 'var(--tablero-tit)' }}>{branding.subtitulo}</div></div>
        </div>
        <div>
          <h1>Obras, servicios y stock en un solo lugar.</h1>
          <p>Instalaciones eléctricas, climatización, seguridad y energías renovables: lo que pasa en cada obra, desde el depósito hasta la firma del cliente.</p>
        </div>
        <div className="small lado-pie" style={{ color: 'var(--tablero-tit)' }}>{empresa.razonSocial} · {empresa.direccion}</div>
        <div className="franja" aria-hidden="true" />
      </aside>
      <main className="login-form">
        <Card pad>
          <div className="row" style={{ marginBottom: 18 }}>
            <div className="grow"><h2 style={{ fontFamily: 'var(--f-cond)', fontSize: 26, fontWeight: 600 }}>{sub || 'Ingresar'}</h2></div>
            <button className="icon-btn" onClick={() => setPref(oscuro ? 'claro' : 'oscuro')} aria-label="Cambiar tema">{oscuro ? <Sun /> : <Moon />}</button>
          </div>
          {children}
        </Card>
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
    <Marco sub={modo === 'registro' ? 'Crear cuenta' : modo === 'recuperar' ? 'Recuperar contraseña' : 'Ingresar al sistema'}>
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
    <Marco sub="Modo local (sin nube)">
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
