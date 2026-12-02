import { useEffect, useMemo, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, BarChart3, Package, PackagePlus, PackageMinus, Bookmark, ClipboardCheck, AlertTriangle,
  FolderKanban, Wrench, ShoppingCart, Inbox, Hammer, Users, Receipt, FileSignature, Truck, Bell, BellRing,
  History, FileBarChart, UserCog, Settings, HelpCircle, Menu, Search, Sun, Moon, Monitor, LogOut, Home,
} from 'lucide-react'
import { useApp } from '../lib/store'
import { useTheme } from '../lib/theme'
import { calcularAlertas, calcularNotificaciones } from '../lib/domain'
import { matches } from '../lib/utils'

const INV = ['Administrador', 'Gestor', 'Responsable de inventario']
export const NAV = [
  { titulo: 'Principal', items: [
    { to: '/', label: 'Panel principal', icon: LayoutDashboard, end: true },
    { to: '/dashboards', label: 'Dashboards', icon: BarChart3 },
  ] },
  { titulo: 'Inventario', items: [
    { to: '/inventario/materiales', label: 'Materiales', icon: Package },
    { to: '/inventario/entradas', label: 'Entradas', icon: PackagePlus, roles: INV },
    { to: '/inventario/salidas', label: 'Salidas', icon: PackageMinus },
    { to: '/inventario/reservas', label: 'Reservas', icon: Bookmark, roles: INV },
    { to: '/inventario/fisico', label: 'Inventario físico', icon: ClipboardCheck, roles: ['Administrador', 'Responsable de inventario'] },
    { to: '/inventario/criticos', label: 'Materiales críticos', icon: AlertTriangle },
  ] },
  { titulo: 'Operación', items: [
    { to: '/proyectos', label: 'Proyectos', icon: FolderKanban },
    { to: '/servicios', label: 'Servicios', icon: Wrench },
    { to: '/solicitar-materiales', label: 'Solicitar materiales', icon: ShoppingCart },
    { to: '/solicitudes', label: 'Solicitudes', icon: Inbox },
    { to: '/patrimonio', label: 'Patrimonio (herramientas)', icon: Hammer },
  ] },
  { titulo: 'Comercial', items: [
    { to: '/clientes', label: 'Clientes', icon: Users, roles: ['Administrador', 'Gestor'] },
    { to: '/facturacion', label: 'Facturación', icon: Receipt, roles: ['Administrador', 'Gestor'] },
  ] },
  { titulo: 'Documentos', items: [
    { to: '/contratos', label: 'Contratos y documentos', icon: FileSignature, roles: ['Administrador', 'Gestor'] },
  ] },
  { titulo: 'Compras', items: [
    { to: '/proveedores', label: 'Proveedores', icon: Truck, roles: INV },
  ] },
  { titulo: 'Seguimiento', items: [
    { to: '/alertas', label: 'Alertas', icon: BellRing, badge: 'alertas' },
    { to: '/notificaciones', label: 'Notificaciones', icon: Bell, badge: 'notif' },
    { to: '/auditoria', label: 'Auditoría', icon: History, roles: ['Administrador', 'Gestor'] },
    { to: '/informes', label: 'Informes', icon: FileBarChart, roles: ['Administrador', 'Gestor'] },
  ] },
  { titulo: 'Administración', items: [
    { to: '/usuarios', label: 'Usuarios', icon: UserCog, roles: ['Administrador'] },
    { to: '/configuracion', label: 'Configuración', icon: Settings, roles: ['Administrador'] },
  ] },
  { titulo: '', items: [{ to: '/ayuda', label: 'Ayuda', icon: HelpCircle }] },
]

export const iniciales = (n = '') => n.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase() || '?'

export default function Layout() {
  const { usuario, data, logout, modo, error, setError } = useApp()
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

  const alertas = useMemo(() => calcularAlertas(data, usuario), [data, usuario])
  const notifs = useMemo(() => calcularNotificaciones(data, usuario).filter((n) => !n.leida), [data, usuario])
  const grupos = NAV.map((g) => ({ ...g, items: g.items.filter((i) => !i.roles || i.roles.includes(usuario.rol)) })).filter((g) => g.items.length)

  const resultados = useMemo(() => {
    if (buscar.trim().length < 2) return []
    const r = []
    data.materiales.forEach((m) => matches(buscar, m.nombre, m.codigo, m.marca) && r.push({ t: 'Material', l: `${m.codigo} · ${m.nombre}`, to: `/inventario/materiales/${m.id}` }))
    data.proyectos.forEach((p) => matches(buscar, p.nombre, p.codigo) && r.push({ t: 'Proyecto', l: `${p.codigo} · ${p.nombre}`, to: `/proyectos/${p.id}` }))
    data.servicios.forEach((s) => matches(buscar, s.codigo, s.tipo, s.direccion, data.clientes.find((c) => c.id === s.clienteId)?.nombre) && r.push({ t: 'Servicio', l: `${s.codigo} · ${s.tipo}`, to: `/servicios/${s.id}` }))
    if (['Administrador', 'Gestor'].includes(usuario.rol)) data.clientes.forEach((c) => matches(buscar, c.nombre, c.cuit) && r.push({ t: 'Cliente', l: c.nombre, to: `/clientes/${c.id}` }))
    data.herramientas.forEach((h) => matches(buscar, h.nombre, h.codigoPatrimonial) && r.push({ t: 'Herramienta', l: `${h.codigoPatrimonial} · ${h.nombre}`, to: '/patrimonio' }))
    return r.slice(0, 12)
  }, [buscar, data, usuario.rol])

  const ThemeIcon = pref === 'sistema' ? Monitor : oscuro ? Moon : Sun
  const esTecnico = usuario.rol === 'Técnico'

  return (
    <div className="app">
      <div className={`drawer-overlay ${drawer ? 'open' : ''}`} onClick={() => setDrawer(false)} />
      <aside className={`sidebar ${drawer ? 'open' : ''}`}>
        <div className="brand"><div className="brand-logo">S</div><div><b>SIELER</b><small>Gestión operativa</small></div></div>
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
        {modo === 'local' && <div className="banner no-print">Modo local: los datos se guardan solo en este navegador. Para guardarlos en la nube y compartirlos entre usuarios, conectá Supabase (ver <NavLink to="/ayuda">Ayuda</NavLink>).</div>}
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
                <button className="item" onClick={logout}><LogOut size={15} style={{ verticalAlign: -3, marginRight: 8 }} />Cerrar sesión</button>
              </div>
            )}
          </div>
        </header>
        <main className="content"><Outlet /></main>
      </div>

      <nav className="bottom-nav no-print">
        <NavLink to="/" end><Home />Inicio</NavLink>
        <NavLink to="/servicios"><Wrench />Servicios</NavLink>
        {esTecnico ? <NavLink to="/solicitar-materiales"><ShoppingCart />Pedir</NavLink> : <NavLink to="/inventario/materiales"><Package />Inventario</NavLink>}
        <NavLink to="/proyectos"><FolderKanban />Proyectos</NavLink>
        <a href="#" onClick={(e) => { e.preventDefault(); setDrawer(true) }}><Menu />Más</a>
      </nav>
    </div>
  )
}
