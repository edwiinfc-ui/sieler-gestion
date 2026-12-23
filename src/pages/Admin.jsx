import { useRef, useState } from 'react'
import { Plus, Download, Upload, Sun, Moon, Monitor, Dices } from 'lucide-react'
import { useApp, COLECCIONES } from '../lib/store'
import { useTheme } from '../lib/theme'
import { ROLES, ROLES_DESC, CONDICIONES_IVA } from '../lib/catalogs'
import { fmtDate, hoy } from '../lib/utils'
import { Badge, Btn, Card, CardHead, DataTable, Field, Input, Modal, PageHead, Select, useForm, useToast } from '../components/ui'
import { iniciales } from '../components/Layout'

const C0 = [{ label: 'Inicio', to: '/' }, { label: 'Administración' }]

export function Usuarios() {
  const { modo } = useApp()
  return (
    <>
      <PageHead crumbs={[...C0, { label: 'Usuarios' }]} title="Usuarios" desc={modo === 'nube' ? 'Cada persona crea su cuenta desde la pantalla de ingreso («Crear cuenta»). Acá la habilitás y le asignás el rol.' : 'Usuarios del modo local.'} />
      <UsuariosTabla />
    </>
  )
}

export function UsuariosTabla() {
  const { data, usuario, modo } = useApp()
  const [edit, setEdit] = useState(null)
  const pendientes = data.usuarios.filter((u) => !u.activo && (!u.rol || u.rol === 'Pendiente'))
  return (
    <>
      <div className="stack">
        <div className="row"><span className="muted small grow">{modo === 'nube' ? 'Cada persona puede crear su cuenta en la pantalla de ingreso, o se la creás vos acá directamente.' : 'Usuarios del modo local.'}</span><Btn variant="primary" icon={Plus} onClick={() => setEdit({})}>Nuevo usuario</Btn></div>
        {pendientes.length > 0 && <Card pad style={{ borderColor: 'var(--warning)' }}><b>{pendientes.length} cuenta(s) esperando habilitación.</b> <span className="muted">Tocá la fila para asignar rol y activar.</span></Card>}
        <Card>
          <DataTable rows={data.usuarios} exportTitle="Usuarios" onRow={(r) => setEdit(r)} initialSort={{ key: 'nombre', dir: 'asc' }} columns={[
            { key: 'nombre', label: 'Nombre', primary: true, render: (r) => <span className="row" style={{ flexWrap: 'nowrap' }}><span className="avatar">{iniciales(r.nombre)}</span>{r.nombre}{r.id === usuario.id && <span className="muted small">(vos)</span>}</span>, value: (r) => r.nombre },
            { key: 'email', label: 'Email' },
            { key: 'rol', label: 'Rol', value: (r) => r.rol || 'Pendiente' },
            { key: 'telefono', label: 'Teléfono' },
            { key: 'activo', label: 'Estado', render: (r) => <Badge tone={r.activo ? 'good' : 'neutral'}>{r.activo ? 'Activo' : 'Inactivo'}</Badge>, value: (r) => (r.activo ? 'Activo' : 'Inactivo') },
          ]} />
        </Card>
        <Card><CardHead title="Roles" sub="Se editan en Configuración → Roles y permisos." /><div className="card-pad dl">{ROLES.map((r) => <div key={r}><span>{r}</span><b className="small">{ROLES_DESC[r]}</b></div>)}</div></Card>
      </div>
      {edit && <UsuarioModal u={edit.id ? edit : null} onClose={() => setEdit(null)} />}
    </>
  )
}

function generarContrasena() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
  const bytes = crypto.getRandomValues(new Uint32Array(10))
  return Array.from(bytes, (n) => chars[n % chars.length]).join('')
}

function UsuarioModal({ u, onClose }) {
  const { guardarUsuario, crearUsuarioAdmin, usuario, modo, data } = useApp()
  const toast = useToast()
  const nuevoEnNube = !u && modo === 'nube'
  const [guardando, setGuardando] = useState(false)
  const f = useForm(u
    ? { ...u, rol: ROLES.includes(u.rol) ? u.rol : 'Técnico', salarioMensual: u.salarioMensual ?? '', horarioEntrada: u.horarioEntrada || '' }
    : { nombre: '', email: '', rol: 'Técnico', telefono: '', fechaIngreso: hoy(), activo: true, salarioMensual: '', horarioEntrada: '', password: nuevoEnNube ? generarContrasena() : '' })
  const yo = u?.id === usuario.id
  const guardar = async () => {
    const reglas = { nombre: 'El nombre es obligatorio.', rol: 'Seleccione un rol.' }
    if (nuevoEnNube) reglas.email = 'El email es obligatorio.'
    if (!f.validar(reglas)) return
    if (f.v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(f.v.email).trim())) return f.setErrs({ email: 'El email no es válido.' })
    if (f.v.email && data.usuarios.some((x) => x.id !== u?.id && String(x.email || '').toLowerCase() === String(f.v.email).trim().toLowerCase())) return f.setErrs({ email: 'Ya hay un usuario con ese email.' })
    if (yo && (!f.v.activo || f.v.rol !== 'Administrador') && data.usuarios.filter((x) => x.rol === 'Administrador' && x.activo).length <= 1) return toast('Tiene que quedar al menos un administrador activo.', 'error')
    if (nuevoEnNube) {
      if (!f.v.password || f.v.password.length < 8) return f.setErrs({ password: 'La contraseña provisoria debe tener al menos 8 caracteres.' })
      setGuardando(true)
      const r = await crearUsuarioAdmin(f.v)
      setGuardando(false)
      if (!r.ok) return toast(r.error, 'error')
      toast('Usuario creado correctamente.'); onClose()
      return
    }
    const ok = await guardarUsuario(f.v, u ? (u.activo !== f.v.activo ? (f.v.activo ? 'Activación de usuario' : 'Desactivación de usuario') : 'Edición de usuario') : 'Alta de usuario')
    if (ok !== false) { toast(u ? 'Usuario actualizado correctamente.' : 'Usuario creado correctamente.'); onClose() }
  }
  return (
    <Modal title={u ? u.nombre : 'Nuevo usuario'} onClose={onClose} footer={<><Btn onClick={onClose}>Cancelar</Btn><Btn variant="primary" onClick={guardar} disabled={guardando}>{guardando ? 'Creando…' : 'Guardar'}</Btn></>}>
      <div className="grid g2">
        <Field label="Nombre completo" req err={f.errs.nombre} className="span2"><Input value={f.v.nombre} onChange={f.set('nombre')} /></Field>
        <Field label="Email" req={nuevoEnNube} err={f.errs.email}><Input type="email" value={f.v.email} onChange={f.set('email')} readOnly={modo === 'nube' && !!u} /></Field>
        <Field label="Teléfono"><Input type="tel" value={f.v.telefono || ''} onChange={f.set('telefono')} /></Field>
        {nuevoEnNube && (
          <Field label="Contraseña provisoria" req err={f.errs.password} hint="Se la pasás a la persona para que entre; después la puede cambiar ella." className="span2">
            <div className="row" style={{ flexWrap: 'nowrap' }}>
              <Input className="grow" value={f.v.password} onChange={f.set('password')} />
              <Btn type="button" icon={Dices} onClick={() => f.set('password')({ target: { value: generarContrasena() } })}>Generar</Btn>
            </div>
          </Field>
        )}
        <Field label="Rol" req hint={ROLES_DESC[f.v.rol]} className="span2"><Select value={f.v.rol} onChange={f.set('rol')} options={ROLES} /></Field>
        <Field label="Fecha de ingreso"><Input type="date" value={f.v.fechaIngreso || ''} onChange={f.set('fechaIngreso')} /></Field>
        <Field label="Acceso"><label className="check" style={{ height: 38 }}><input type="checkbox" checked={!!f.v.activo} onChange={f.set('activo')} />Usuario activo</label></Field>
        <Field label="Horario de entrada habitual" hint="Opcional. Se usa en Fichaje para avisar llegadas tarde."><Input type="time" value={f.v.horarioEntrada} onChange={f.set('horarioEntrada')} /></Field>
        <Field label="Sueldo mensual" hint="Opcional. Es la base para emitir los recibos de sueldo quincenales."><Input type="number" min="0" step="0.01" value={f.v.salarioMensual} onChange={f.set('salarioMensual')} /></Field>
      </div>
    </Modal>
  )
}

export function Ayuda() {
  const { modo, usuario } = useApp()
  return (
    <>
      <PageHead crumbs={[{ label: 'Inicio', to: '/' }, { label: 'Ayuda' }]} title="Ayuda" desc="Cómo usar Sieler · Gestión." />
      <div className="stack">
        <Card pad>
          <h3 style={{ marginBottom: 8 }}>Uso diario</h3>
          <ol style={{ margin: 0, paddingLeft: 20, lineHeight: 1.8 }}>
            <li><b>Fichar:</b> cada persona entra a <i>Fichar</i> (o desde el panel principal) y toca <i>Fichar entrada</i>, <i>Empezar pausa</i>, <i>Volver de la pausa</i> y <i>Fichar salida</i>. Se guarda la hora del servidor (no se puede adelantar cambiando el reloj del celular) y la ubicación. Quien tiene el permiso de asistencia ve en <i>Asistencia del equipo</i> quién está trabajando, las jornadas, las horas extra y los problemas de cada jornada. Si alguien se olvidó de fichar, fichó mal o necesita cargar otro día, hace un <i>pedido de corrección</i> con motivo; las marcas solo cambian cuando otra persona con permiso de asistencia lo aprueba (nadie aprueba lo propio, salvo el Administrador). Todo queda en la auditoría.</li>
            <li><b>Servicios:</b> el gestor crea el servicio y asigna un técnico. El técnico lo ve en su celular, toca <i>Iniciar</i>, carga fotos, materiales usados, describe el trabajo y le pasa el celular al cliente para que firme. Después <i>Finaliza</i> y puede descargar la constancia en PDF.</li>
            <li><b>Materiales:</b> el stock se calcula solo a partir de las entradas, salidas, devoluciones y ajustes. Las reservas apartan material sin descontarlo.</li>
            <li><b>Solicitudes:</b> el técnico pide materiales; el gestor o el responsable de inventario aprueba y entrega (se registra la salida).</li>
            <li><b>Patrimonio:</b> prestá herramientas a técnicos con fecha de devolución; las vencidas aparecen en Alertas.</li>
            <li><b>Contratos:</b> generá el texto desde la plantilla y que cada parte firme desde la pantalla.</li>
            <li><b>Tema claro/oscuro:</b> botón de sol/luna arriba a la derecha, o desde tu menú de usuario.</li>
            <li><b>En el celular:</b> desde el navegador, «Agregar a pantalla de inicio» para usarlo como una app.</li>
          </ol>
        </Card>
        {usuario.rol === 'Administrador' && (
          <Card pad>
            <h3 style={{ marginBottom: 8 }}>Conectar la base de datos (Supabase) {modo === 'nube' && <Badge tone="good">Conectado</Badge>}</h3>
            <ol style={{ margin: 0, paddingLeft: 20, lineHeight: 1.8 }}>
              <li>Crear un proyecto gratis en <a href="https://supabase.com" target="_blank" rel="noreferrer">supabase.com</a>.</li>
              <li>En <i>SQL Editor</i>, pegar y ejecutar el archivo <code>supabase/schema.sql</code> del repositorio.</li>
              <li>En <i>Project Settings → API</i> copiar la <b>Project URL</b> y la clave <b>anon public</b>.</li>
              <li>En GitHub: <i>Settings → Secrets and variables → Actions</i>, crear <code>VITE_SUPABASE_URL</code> y <code>VITE_SUPABASE_ANON_KEY</code>. La próxima publicación ya usa la nube.</li>
              <li>Entrar a la app, tocar <i>Crear cuenta</i>. La <b>primera cuenta</b> queda como Administrador; las demás se habilitan desde <i>Usuarios</i>.</li>
              <li>Si venías usando el modo local: descargá un respaldo en Configuración (modo local) y subilo después en Configuración (modo nube).</li>
            </ol>
          </Card>
        )}
      </div>
    </>
  )
}
