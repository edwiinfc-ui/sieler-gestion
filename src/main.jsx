import { Component, StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/500.css'
import '@fontsource/ibm-plex-sans/600.css'
import '@fontsource/ibm-plex-sans-condensed/600.css'
import '@fontsource/libre-franklin/300.css'
import '@fontsource/libre-franklin/700.css'
import '@fontsource/libre-franklin/800.css'
import './styles.css'
import { AppProvider, useApp } from './lib/store'
import { ThemeProvider } from './lib/theme'
import { ToastProvider } from './components/ui'
import Layout from './components/Layout'
import Intro from './components/Intro'
import { LoginNube, LoginLocal, Pendiente, Cargando, NuevaClave } from './pages/Login'
import Panel from './pages/Panel'

const L = (f, n) => lazy(() => f().then((m) => ({ default: m[n] || m.default })))
const im = () => import('./pages/Inventario')
const op = () => import('./pages/Operacion')
const co = () => import('./pages/Comercial')
const se = () => import('./pages/Seguimiento')
const ad = () => import('./pages/Admin')

const Materiales = L(im, 'Materiales'), MaterialForm = L(im, 'MaterialForm'), MaterialDetalle = L(im, 'MaterialDetalle')
const Movimientos = L(im, 'Movimientos'), Reservas = L(im, 'Reservas'), InventarioFisico = L(im, 'InventarioFisico'), Criticos = L(im, 'Criticos')
const Proyectos = L(op, 'Proyectos'), ProyectoForm = L(op, 'ProyectoForm'), ProyectoDetalle = L(op, 'ProyectoDetalle')
const Servicios = L(op, 'Servicios'), ServicioForm = L(op, 'ServicioForm'), ServicioDetalle = L(op, 'ServicioDetalle')
const SolicitarMateriales = L(op, 'SolicitarMateriales'), Solicitudes = L(op, 'Solicitudes'), Patrimonio = L(op, 'Patrimonio')
const Terceros = L(co, 'Terceros'), TerceroDetalle = L(co, 'TerceroDetalle'), Facturacion = L(co, 'Facturacion'), ComprobanteForm = L(co, 'ComprobanteForm')
const Contratos = L(co, 'Contratos'), ContratoForm = L(co, 'ContratoForm'), ContratoDetalle = L(co, 'ContratoDetalle')
const Alertas = L(se, 'Alertas'), Notificaciones = L(se, 'Notificaciones'), Auditoria = L(se, 'Auditoria'), Informes = L(se, 'Informes')
const bi = () => import('./pages/bi/Dashboards')
const fu = () => import('./pages/bi/Fuentes')
const Dashboards = L(bi, 'Dashboards'), DashboardRuta = L(bi, 'DashboardRuta'), PanelesPrincipales = L(bi, 'PanelesPrincipales'), Fuentes = L(fu, 'Fuentes'), FuenteEditor = L(fu, 'FuenteEditor')
const Usuarios = L(ad, 'Usuarios'), Ayuda = L(ad, 'Ayuda')
const Configuracion = lazy(() => import('./pages/Configuracion'))
const fi = () => import('./pages/Fichaje')
const Fichar = L(fi, 'Fichar'), Asistencia = L(fi, 'Asistencia')
const re = () => import('./pages/Recibos')
const Recibos = L(re, 'Recibos'), ReciboForm = L(re, 'ReciboForm'), ReciboDetalle = L(re, 'ReciboDetalle')
const cq = () => import('./pages/Cotizaciones')
const Cotizaciones = L(cq, 'Cotizaciones'), CotizacionForm = L(cq, 'CotizacionForm'), CotizacionDetalle = L(cq, 'CotizacionDetalle')

// Si algo falla, mostrar un aviso con opción de recargar en lugar de una pantalla en blanco
class ErrorPantalla extends Component {
  constructor(p) { super(p); this.state = { error: null } }
  static getDerivedStateFromError(error) { return { error } }
  componentDidCatch(error, info) { console.error('Error en la pantalla:', error, info?.componentStack) }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="empty" style={{ minHeight: '60vh' }}>
        <div style={{ maxWidth: 460 }}>
          <h2 style={{ marginBottom: 8 }}>Algo salió mal en esta pantalla</h2>
          <p className="muted">Tus datos no se perdieron. Probá recargar; si vuelve a pasar, avisale al administrador con lo que estabas haciendo.</p>
          <p className="small muted" style={{ wordBreak: 'break-word' }}>{String(this.state.error?.message || this.state.error)}</p>
          <div className="row" style={{ justifyContent: 'center', marginTop: 12 }}>
            <button className="btn primary" onClick={() => location.reload()}>Recargar</button>
            <button className="btn" onClick={() => { location.hash = '#/'; this.setState({ error: null }) }}>Ir al inicio</button>
          </div>
        </div>
      </div>
    )
  }
}

function Gate() {
  const { modo, estado, usuario, error, recuperando } = useApp()
  if (recuperando) return <NuevaClave />
  if (modo === 'local') return usuario ? <Rutas /> : <LoginLocal />
  if (estado === 'iniciando' || estado === 'cargando') return <Cargando />
  if (estado === 'sin-sesion') return <LoginNube />
  if (estado === 'pendiente') return <Pendiente />
  if (estado === 'error') return <Cargando texto={'Error al conectar con la base de datos: ' + error} />
  return usuario ? <Rutas /> : <Cargando />
}

function Rutas() {
  return (
    <Suspense fallback={<div className="muted" style={{ padding: 30 }}>Cargando…</div>}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Panel />} />
          <Route path="fichaje" element={<Fichar />} />
          <Route path="asistencia" element={<Asistencia />} />
          <Route path="recibos" element={<Recibos />} />
          <Route path="recibos/nuevo" element={<ReciboForm />} />
          <Route path="recibos/:id" element={<ReciboDetalle />} />
          <Route path="dashboards" element={<Dashboards />} />
          <Route path="dashboards/fuentes" element={<Fuentes />} />
          <Route path="dashboards/fuentes/:id" element={<FuenteEditor />} />
          <Route path="dashboards/paneles" element={<PanelesPrincipales />} />
          <Route path="dashboards/:id" element={<DashboardRuta />} />
          <Route path="inventario/materiales" element={<Materiales />} />
          <Route path="inventario/materiales/nuevo" element={<MaterialForm />} />
          <Route path="inventario/materiales/:id" element={<MaterialDetalle />} />
          <Route path="inventario/materiales/:id/editar" element={<MaterialForm />} />
          <Route path="inventario/entradas" element={<Movimientos tipo="Entrada" />} />
          <Route path="inventario/salidas" element={<Movimientos tipo="Salida" />} />
          <Route path="inventario/reservas" element={<Reservas />} />
          <Route path="inventario/fisico" element={<InventarioFisico />} />
          <Route path="inventario/criticos" element={<Criticos />} />
          <Route path="proyectos" element={<Proyectos />} />
          <Route path="proyectos/nuevo" element={<ProyectoForm />} />
          <Route path="proyectos/:id" element={<ProyectoDetalle />} />
          <Route path="proyectos/:id/editar" element={<ProyectoForm />} />
          <Route path="servicios" element={<Servicios />} />
          <Route path="servicios/nuevo" element={<ServicioForm />} />
          <Route path="servicios/:id" element={<ServicioDetalle />} />
          <Route path="servicios/:id/editar" element={<ServicioForm />} />
          <Route path="solicitar-materiales" element={<SolicitarMateriales />} />
          <Route path="solicitudes" element={<Solicitudes />} />
          <Route path="patrimonio" element={<Patrimonio />} />
          <Route path="clientes" element={<Terceros tipo="clientes" />} />
          <Route path="clientes/:id" element={<TerceroDetalle tipo="clientes" />} />
          <Route path="proveedores" element={<Terceros tipo="proveedores" />} />
          <Route path="proveedores/:id" element={<TerceroDetalle tipo="proveedores" />} />
          <Route path="cotizaciones" element={<Cotizaciones />} />
          <Route path="cotizaciones/nueva" element={<CotizacionForm />} />
          <Route path="cotizaciones/:id" element={<CotizacionDetalle />} />
          <Route path="cotizaciones/:id/editar" element={<CotizacionForm />} />
          <Route path="facturacion" element={<Facturacion />} />
          <Route path="facturacion/nuevo" element={<ComprobanteForm />} />
          <Route path="facturacion/:id/editar" element={<ComprobanteForm />} />
          <Route path="contratos" element={<Contratos />} />
          <Route path="contratos/nuevo" element={<ContratoForm />} />
          <Route path="contratos/:id" element={<ContratoDetalle />} />
          <Route path="contratos/:id/editar" element={<ContratoForm />} />
          <Route path="alertas" element={<Alertas />} />
          <Route path="notificaciones" element={<Notificaciones />} />
          <Route path="auditoria" element={<Auditoria />} />
          <Route path="informes" element={<Informes />} />
          <Route path="usuarios" element={<Usuarios />} />
          <Route path="configuracion" element={<Configuracion />} />
          <Route path="ayuda" element={<Ayuda />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  )
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ThemeProvider>
      <AppProvider>
        <ToastProvider>
          <HashRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><ErrorPantalla><Intro><Gate /></Intro></ErrorPantalla></HashRouter>
        </ToastProvider>
      </AppProvider>
    </ThemeProvider>
  </StrictMode>,
)
