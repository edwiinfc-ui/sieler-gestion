import { useEffect, useMemo, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, BarChart3, Package, PackagePlus, PackageMinus, Bookmark, ClipboardCheck, AlertTriangle,
  FolderKanban, Wrench, ShoppingCart, Inbox, Hammer, Users, Receipt, FileSignature, Truck, Bell, BellRing,
  History, FileBarChart, UserCog, Settings, HelpCircle, Menu, Search, Sun, Moon, Monitor, LogOut, Home, Calculator, Lock, Clock, CalendarClock, Banknote,
} from 'lucide-react'
import { useApp } from '../lib/store'
import { useTheme } from '../lib/theme'
import { calcularAlertas, calcularNotificaciones, puede, puedeAlguno, veTodo } from '../lib/domain'
import { matches, hoy } from '../lib/utils'
import { PORTADA_DEFAULT, avisosVigentes } from '../lib/catalogs'
import { ICONO_AVISO, tonoAviso, OpcionesAcceso } from '../pages/Login'
import { X } from 'lucide-react'

// Pantallas "abiertas a todos" por diseño (la propia pantalla no chequea permiso): se accede por un
// link directo aunque el ítem de NAV que las agrupa pida un permiso (p. ej. un empleado sin el
// permiso 'contratos' puede igual firmar SU contrato, y sin 'recibos' puede ver y firmar SU recibo).
const RUTAS_ABIERTAS = [/^\/contratos\/[^/]+$/, /^\/recibos\/[^/]+$/]

export const NAV = [
  { titulo: 'Principal', items: [
    { to: '/', label: 'Panel principal', icon: LayoutDashboard, end: true },
    { to: '/fichaje', label: 'Fichar', icon: Clock },
    { to: '/dashboards', label: 'Dashboards', icon: BarChart3 },
  ] },
  { titulo: 'Inventario', items: [
    { to: '/inventario/materiales', label: 'Materiales', icon: Package },
    { to: '/inventario/entradas', label: 'Entradas', icon: PackagePlus, perm: ['inventario.movimientos'] },
    { to: '/inventario/salidas', label: 'Salidas', icon: PackageMinus, perm: ['inventario.movimientos', 'salidas.propias'] },
    { to: '/inventario/reservas', label: 'Reservas', icon: Bookmark, perm: ['reservas'] },
    { to: '/inventario/fisico', label: 'Inventario físico', icon: ClipboardCheck, perm: ['inventario.fisico'] },
    { to: '/inventario/criticos', label: 'Materiales críticos', icon: AlertTriangle },
  ] },
  { titulo: 'Operación', items: [
    { to: '/proyectos', label: 'Proyectos', icon: FolderKanban },
    { to: '/servicios', label: 'Servicios', icon: Wrench },
    { to: '/solicitar-materiales', label: 'Solicitar materiales', icon: ShoppingCart, perm: ['solicitar'] },
    { to: '/solicitudes', label: 'Solicitudes', icon: Inbox, perm: ['solicitar', 'solicitudes.aprobar'] },
    { to: '/patrimonio', label: 'Patrimonio (herramientas)', icon: Hammer },
  ] },
  { titulo: 'Comercial', items: [
    { to: '/clientes', label: 'Clientes', icon: Users, perm: ['clientes'] },
    { to: '/cotizaciones', label: 'Cotizaciones', icon: Calculator, perm: ['cotizaciones'] },
    { to: '/facturacion', label: 'Facturación', icon: Receipt, perm: ['facturacion'] },
  ] },
  { titulo: 'Documentos', items: [
    { to: '/contratos', label: 'Contratos y documentos', icon: FileSignature, perm: ['contratos'] },
  ] },
  { titulo: 'Compras', items: [
    { to: '/proveedores', label: 'Proveedores', icon: Truck, perm: ['proveedores'] },
  ] },
  { titulo: 'Seguimiento', items: [
    { to: '/alertas', label: 'Alertas', icon: BellRing, badge: 'alertas' },
    { to: '/notificaciones', label: 'Notificaciones', icon: Bell, badge: 'notif' },
    { to: '/auditoria', label: 'Auditoría', icon: History, perm: ['auditoria'] },
    { to: '/informes', label: 'Informes', icon: FileBarChart, perm: ['informes'] },
  ] },
  { titulo: 'Personal', items: [
    { to: '/asistencia', label: 'Asistencia del equipo', icon: CalendarClock, perm: ['asistencia'] },
    { to: '/recibos', label: 'Recibos de sueldo', icon: Banknote, perm: ['recibos'] },
  ] },
  { titulo: 'Administración', items: [
    { to: '/usuarios', label: 'Usuarios', icon: UserCog, perm: ['usuarios'] },
    { to: '/configuracion', label: 'Configuración', icon: Settings, perm: ['configuracion'] },
  ] },
  { titulo: '', items: [{ to: '/ayuda', label: 'Ayuda', icon: HelpCircle }] },
]

// Logo con respaldo: si la imagen no carga, muestra la inicial
export function LogoMarca({ branding }) {
  const [err, setErr] = useState('')
  return branding.logo && err !== branding.logo ? <img src={branding.logo} alt="" onError={() => setErr(branding.logo)} /> : (branding.nombre || 'S')[0]
}

export const iniciales = (n = '') => n.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase() || '?'

export default function Layout() {
  const { usuario, data, logout, modo, error, setError, branding } = useApp()
  const { pref, setPref, oscuro } = useTheme()
  const [drawer, setDrawer] = useState(false)
  const [userMenu, setUserMenu] = useState(false)
  const [buscar, setBuscar] = useState('')
  const [buscarAbierto, setBuscarAbierto] = useState(false)
  const loc = useLocation()
  const nav = useNavigate()
  const menuRef = useRef(null)

  useEffect(() => { setDrawer(false); setUserMenu(false); setBuscar(''); setBuscarAbierto(false); window.scrollTo(0, 0) }, [loc.pathname])
  useEffect(() => {
    const h = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) setUserMenu(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])

  const [cerrados, setCerrados] = useState(() => { try { return JSON.parse(localStorage.getItem('sieler.avisosCerrados') || '[]') } catch { return [] } })
  const avisos = avisosVigentes({ ...PORTADA_DEFAULT, ...(data.config.find((c) => c.id === 'portada') || {}) }, hoy(), true).filter((a) => !cerrados.includes(a.id + (a.actualizado || '')))
  const cerrarAviso = (a) => { const l = [...cerrados, a.id + (a.actualizado || '')].slice(-50); setCerrados(l); try { localStorage.setItem('sieler.avisosCerrados', JSON.stringify(l)) } catch {} }
  const alertas = useMemo(() => calcularAlertas(data, usuario), [data, usuario])
  const notifs = useMemo(() => calcularNotificaciones(data, usuario).filter((n) => !n.leida), [data, usuario])
  const grupos = NAV.map((g) => ({ ...g, items: g.items.filter((i) => puedeAlguno(usuario, i.perm)) })).filter((g) => g.items.length)
  const itemActual = NAV.flatMap((g) => g.items).filter((i) => i.to !== '/' && (loc.pathname === i.to || loc.pathname.startsWith(i.to + '/'))).sort((a, b) => b.to.length - a.to.length)[0]
  const bloqueado = itemActual && !puedeAlguno(usuario, itemActual.perm) && !RUTAS_ABIERTAS.some((r) => r.test(loc.pathname))

  const resultados = useMemo(() => {
    if (buscar.trim().length < 2) return []
    const r = []
    data.materiales.forEach((m) => matches(buscar, m.nombre, m.codigo, m.marca) && r.push({ t: 'Material', l: `${m.codigo} · ${m.nombre}`, to: `/inventario/materiales/${m.id}` }))
    data.proyectos.forEach((p) => matches(buscar, p.nombre, p.codigo) && r.push({ t: 'Proyecto', l: `${p.codigo} · ${p.nombre}`, to: `/proyectos/${p.id}` }))
    data.servicios.forEach((s) => matches(buscar, s.codigo, s.tipo, s.direccion, data.clientes.find((c) => c.id === s.clienteId)?.nombre) && r.push({ t: 'Servicio', l: `${s.codigo} · ${s.tipo}`, to: `/servicios/${s.id}` }))
    if (puede(usuario, 'clientes')) data.clientes.forEach((c) => matches(buscar, c.nombre, c.cuit) && r.push({ t: 'Cliente', l: c.nombre, to: `/clientes/${c.id}` }))
    data.herramientas.forEach((h) => matches(buscar, h.nombre, h.codigoPatrimonial) && r.push({ t: 'Herramienta', l: `${h.codigoPatrimonial} · ${h.nombre}`, to: '/patrimonio' }))
    return r.slice(0, 12)
  }, [buscar, data, usuario.rol])

  const ThemeIcon = pref === 'sistema' ? Monitor : oscuro ? Moon : Sun
  const esTecnico = !veTodo(usuario)

  return (
    <div className="app">
      <div className={`drawer-overlay ${drawer ? 'open' : ''}`} onClick={() => setDrawer(false)} />
      <aside className={`sidebar ${drawer ? 'open' : ''}`}>
        <div className="brand"><div className="brand-logo"><LogoMarca branding={branding} /></div><div><b>{branding.nombre}</b><small>{branding.subtitulo}</small></div></div>
        <nav className="nav">
          {grupos.map((g) => (
            <div className="nav-group" key={g.titulo || 'x'}>
              {g.titulo && <div className="nav-title">{g.titulo}</div>}
              {g.items.map((i) => {
                const n = i.badge === 'alertas' ? alertas.length : i.badge === 'notif' ? notifs.length : 0
                return <NavLink key={i.to} to={i.to} end={i.end}><i.icon />{i.label}{n > 0 && <span className="count">{n}</span>}</NavLink>
              })}
            </div>
          ))}
        </nav>
      </aside>

      <div className="main">
        {modo === 'local' && <div className="banner no-print"><span className="largo">Modo local: los datos se guardan solo en este navegador. Para guardarlos en la nube y compartirlos entre usuarios, conectá Supabase (ver <NavLink to="/ayuda">Ayuda</NavLink>).</span><span className="corto">Modo local: datos solo en este celular. <NavLink to="/ayuda">Ayuda</NavLink></span></div>}
        {avisos.map((a) => { const I = ICONO_AVISO[a.tipo]; return (
          <div key={a.id} className={`aviso-sis t-${tonoAviso(a.tipo)} no-print`} role={a.tipo === 'urgente' ? 'alert' : 'note'}>
            {I && <I aria-hidden="true" />}<div>{a.titulo && <b>{a.titulo}</b>}<span style={{ whiteSpace: 'pre-line', color: 'var(--text)' }}>{a.texto}</span></div>
            <button className="x" onClick={() => cerrarAviso(a)} aria-label="Cerrar aviso"><X size={16} /></button>
          </div>) })}
        {error && <div className="banner" style={{ background: 'var(--critical-soft)', color: 'var(--critical)' }}>{error} <a href="#" onClick={(e) => { e.preventDefault(); setError('') }}>Cerrar</a></div>}
        <header className="topbar">
          <button className="icon-btn menu-btn" onClick={() => setDrawer(true)} aria-label="Menú"><Menu /></button>
          <div className={`search ${buscarAbierto ? 'open' : ''}`}>
            <Search />
            <input className="input" placeholder="Buscar materiales, proyectos, servicios…" value={buscar} onChange={(e) => setBuscar(e.target.value)} onBlur={() => setTimeout(() => setBuscarAbierto(false), 200)} autoFocus={buscarAbierto} />
            {resultados.length > 0 && (
              <div className="dropdown" style={{ left: 0, right: 0 }}>
                {resultados.map((r, i) => <button key={i} className="item" onMouseDown={() => nav(r.to)}><small>{r.t}</small>{r.l}</button>)}
              </div>
            )}
          </div>
          <button className="icon-btn search-toggle" onClick={() => setBuscarAbierto(true)} aria-label="Buscar"><Search /></button>
          <button className="icon-btn" title={`Tema: ${pref}`} onClick={() => setPref(pref === 'sistema' ? (oscuro ? 'claro' : 'oscuro') : pref === 'claro' ? 'oscuro' : 'sistema')} aria-label="Cambiar tema"><ThemeIcon /></button>
          <button className="icon-btn" onClick={() => nav('/notificaciones')} aria-label="Notificaciones"><Bell />{notifs.length + alertas.length > 0 && <span className="dot">{notifs.length + alertas.length}</span>}</button>
          <div style={{ position: 'relative' }} ref={menuRef}>
            <button className="user-btn" onClick={() => setUserMenu((v) => !v)}>
              <span className="avatar">{iniciales(usuario.nombre)}</span>
              <span className="who"><b>{usuario.nombre}</b><small>{usuario.rol}</small></span>
            </button>
            {userMenu && (
              <div className="dropdown">
                <div className="item" style={{ cursor: 'default' }}><b>{usuario.nombre}</b><small>{usuario.email} · {usuario.rol}</small></div>
                <div className="item" style={{ cursor: 'default' }}>
                  <small style={{ marginBottom: 6 }}>Tema</small>
                  <div className="row" style={{ gap: 6 }}>
                    {[['claro', Sun, 'Claro'], ['oscuro', Moon, 'Oscuro'], ['sistema', Monitor, 'Auto']].map(([k, I, l]) => (
                      <button key={k} className={`btn sm ${pref === k ? 'primary' : ''}`} onClick={() => setPref(k)}><I />{l}</button>
                    ))}
                  </div>
                </div>
                <div className="item" style={{ cursor: 'default' }}>
                  <small style={{ marginBottom: 6 }}>Accesibilidad</small>
                  <OpcionesAcceso conTema={false} />
                </div>
                <button className="item" onClick={logout}><LogOut size={15} style={{ verticalAlign: -3, marginRight: 8 }} />Cerrar sesión</button>
              </div>
            )}
          </div>
        </header>
        <main className="content">{bloqueado ? <div className="empty"><Lock /><div>No tenés permiso para entrar a «{itemActual.label}». Pedile acceso a un administrador.</div></div> : <Outlet />}</main>
      </div>

      <nav className="bottom-nav no-print">
        <NavLink to="/" end><Home />Inicio</NavLink>
        <NavLink to="/fichaje"><Clock />Fichar</NavLink>
        <NavLink to="/servicios"><Wrench />Servicios</NavLink>
        {esTecnico && puede(usuario, 'solicitar') ? <NavLink to="/solicitar-materiales"><ShoppingCart />Pedir</NavLink> : <NavLink to="/inventario/materiales"><Package />Inventario</NavLink>}
        <a href="#" onClick={(e) => { e.preventDefault(); setDrawer(true) }}><Menu />Más</a>
      </nav>
    </div>
  )
}
