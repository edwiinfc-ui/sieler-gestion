import { useRef, useState } from 'react'
import { Plus, Download, Upload, Sun, Moon, Monitor } from 'lucide-react'
import { useApp, COLECCIONES } from '../lib/store'
import { useTheme } from '../lib/theme'
import { ROLES, ROLES_DESC, CONDICIONES_IVA } from '../lib/catalogs'
import { fmtDate, hoy } from '../lib/utils'
import { Badge, Btn, Card, CardHead, DataTable, Field, Input, Modal, PageHead, Select, useForm, useToast } from '../components/ui'
import { iniciales } from '../components/Layout'

const C0 = [{ label: 'Inicio', to: '/' }, { label: 'Administración' }]

export function Usuarios() {
  const { data, usuario, modo } = useApp()
  const [edit, setEdit] = useState(null)
  const pendientes = data.usuarios.filter((u) => !u.activo && (!u.rol || u.rol === 'Pendiente'))
  return (
    <>
      <PageHead crumbs={[...C0, { label: 'Usuarios' }]} title="Usuarios" desc={modo === 'nube' ? 'Cada persona crea su cuenta desde la pantalla de ingreso («Crear cuenta»). Acá la habilitás y le asignás el rol.' : 'Usuarios del modo local.'}>
        {modo === 'local' && <Btn variant="primary" icon={Plus} onClick={() => setEdit({})}>Nuevo usuario</Btn>}
      </PageHead>
      <div className="stack">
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
        <Card><CardHead title="Roles" /><div className="card-pad dl">{ROLES.map((r) => <div key={r}><span>{r}</span><b className="small">{ROLES_DESC[r]}</b></div>)}</div></Card>
      </div>
      {edit && <UsuarioModal u={edit.id ? edit : null} onClose={() => setEdit(null)} />}
    </>
  )
}

function UsuarioModal({ u, onClose }) {
  const { guardarUsuario, usuario, modo, data } = useApp()
  const toast = useToast()
  const f = useForm(u ? { ...u, rol: ROLES.includes(u.rol) ? u.rol : 'Técnico' } : { nombre: '', email: '', rol: 'Técnico', telefono: '', fechaIngreso: hoy(), activo: true })
  const yo = u?.id === usuario.id
  const guardar = async () => {
    if (!f.validar({ nombre: 'El nombre es obligatorio.', rol: 'Seleccione un rol.' })) return
    if (yo && (!f.v.activo || f.v.rol !== 'Administrador') && data.usuarios.filter((x) => x.rol === 'Administrador' && x.activo).length <= 1) return toast('Tiene que quedar al menos un administrador activo.', 'error')
    const ok = await guardarUsuario(f.v, u ? (u.activo !== f.v.activo ? (f.v.activo ? 'Activación de usuario' : 'Desactivación de usuario') : 'Edición de usuario') : 'Alta de usuario')
    if (ok !== false) { toast(u ? 'Usuario actualizado correctamente.' : 'Usuario creado correctamente.'); onClose() }
  }
  return (
    <Modal title={u ? u.nombre : 'Nuevo usuario'} onClose={onClose} footer={<><Btn onClick={onClose}>Cancelar</Btn><Btn variant="primary" onClick={guardar}>Guardar</Btn></>}>
      <div className="grid g2">
        <Field label="Nombre completo" req err={f.errs.nombre} className="span2"><Input value={f.v.nombre} onChange={f.set('nombre')} /></Field>
        <Field label="Email"><Input type="email" value={f.v.email} onChange={f.set('email')} readOnly={modo === 'nube'} /></Field>
        <Field label="Teléfono"><Input type="tel" value={f.v.telefono || ''} onChange={f.set('telefono')} /></Field>
        <Field label="Rol" req hint={ROLES_DESC[f.v.rol]} className="span2"><Select value={f.v.rol} onChange={f.set('rol')} options={ROLES} /></Field>
        <Field label="Fecha de ingreso"><Input type="date" value={f.v.fechaIngreso || ''} onChange={f.set('fechaIngreso')} /></Field>
        <Field label="Acceso"><label className="check" style={{ height: 38 }}><input type="checkbox" checked={!!f.v.activo} onChange={f.set('activo')} />Usuario activo</label></Field>
      </div>
    </Modal>
  )
}

export function Configuracion() {
  const { empresa, guardarEmpresa, data, modo, importarLocal, auditar } = useApp()
  const { pref, setPref } = useTheme()
  const toast = useToast()
  const f = useForm(empresa)
  const file = useRef(null)
  const [importando, setImportando] = useState(null)
  const guardar = () => { if (!f.validar({ razonSocial: 'La razón social es obligatoria.' })) return; guardarEmpresa({ ...f.v, stockMinimoDefault: Number(f.v.stockMinimoDefault) || 0 }); toast('Configuración guardada.') }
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
  const leer = (e) => {
    const fl = e.target.files[0]; e.target.value = ''
    if (!fl) return
    fl.text().then((t) => { try { setImportando(JSON.parse(t)) } catch { toast('El archivo no es un respaldo válido.', 'error') } })
  }
  return (
    <>
      <PageHead crumbs={[...C0, { label: 'Configuración' }]} title="Configuración del sistema" desc="Datos de la empresa (aparecen en los PDF), preferencias y respaldo." />
      <div className="stack">
        <Card>
          <CardHead title="Datos de la empresa" />
          <div className="card-pad">
            <div className="grid g2">
              <Field label="Razón social" req err={f.errs.razonSocial}><Input value={f.v.razonSocial} onChange={f.set('razonSocial')} /></Field>
              <Field label="CUIT"><Input value={f.v.cuit} onChange={f.set('cuit')} /></Field>
              <Field label="Condición frente al IVA"><Select placeholder="Seleccionar…" value={f.v.condicionIva} onChange={f.set('condicionIva')} options={CONDICIONES_IVA} /></Field>
              <Field label="Ingresos Brutos (IIBB)"><Input value={f.v.ingresosBrutos} onChange={f.set('ingresosBrutos')} /></Field>
              <Field label="Inicio de actividades"><Input type="date" value={f.v.inicioActividades} onChange={f.set('inicioActividades')} /></Field>
              <Field label="Punto(s) de venta" hint="Separados por coma. El primero se usa por defecto."><Input value={f.v.puntosVenta} onChange={f.set('puntosVenta')} /></Field>
              <Field label="Dirección" className="span2"><Input value={f.v.direccion} onChange={f.set('direccion')} /></Field>
              <Field label="Teléfono"><Input value={f.v.telefono} onChange={f.set('telefono')} /></Field>
              <Field label="Email"><Input value={f.v.email} onChange={f.set('email')} /></Field>
              <Field label="Moneda del sistema"><Select value={f.v.moneda} onChange={f.set('moneda')} options={['ARS', 'USD']} /></Field>
              <Field label="Stock mínimo por defecto" hint="Se propone al crear materiales nuevos."><Input type="number" value={f.v.stockMinimoDefault} onChange={f.set('stockMinimoDefault')} /></Field>
            </div>
            <div style={{ marginTop: 16 }}><Btn variant="primary" onClick={guardar}>Guardar</Btn></div>
          </div>
        </Card>
        <Card>
          <CardHead title="Apariencia" sub="Se guarda en este dispositivo." />
          <div className="card-pad row">
            {[['claro', Sun, 'Claro'], ['oscuro', Moon, 'Oscuro'], ['sistema', Monitor, 'Automático (según el dispositivo)']].map(([k, I, l]) => <Btn key={k} variant={pref === k ? 'primary' : ''} icon={I} onClick={() => setPref(k)}>{l}</Btn>)}
          </div>
        </Card>
        <Card>
          <CardHead title="Respaldo de datos" sub={modo === 'nube' ? 'Los datos están en Supabase. Igual conviene descargar un respaldo cada tanto.' : 'En modo local los datos viven solo en este navegador: descargá respaldos seguido.'} />
          <div className="card-pad row">
            <Btn icon={Download} onClick={backup}>Descargar respaldo (.json)</Btn>
            <Btn icon={Upload} onClick={() => file.current.click()}>{modo === 'nube' ? 'Subir respaldo a la nube' : 'Restaurar respaldo'}</Btn>
            <input ref={file} type="file" accept="application/json" hidden onChange={leer} />
          </div>
        </Card>
        <Card pad><span className="muted small">Modo de datos: <b>{modo === 'nube' ? 'Nube (Supabase)' : 'Local (este navegador)'}</b> · Versión 2.0 · {fmtDate(hoy())}</span></Card>
      </div>
      {importando && <Modal title="Importar respaldo" onClose={() => setImportando(null)} footer={<><Btn onClick={() => setImportando(null)}>Cancelar</Btn><Btn variant="primary" onClick={async () => { try { await importarLocal(importando); toast('Respaldo importado.') } catch (e) { toast('Error: ' + e.message, 'error') } setImportando(null) }}>Importar</Btn></>}>
        <p style={{ marginTop: 0 }}>{modo === 'nube' ? 'Se van a subir a la nube todos los registros del archivo (los que tengan el mismo id se reemplazan).' : 'Se van a reemplazar TODOS los datos de este navegador por los del archivo.'}</p>
        <div className="small muted">{COLECCIONES.filter((c) => importando[c]?.length).map((c) => `${c}: ${importando[c].length}`).join(' · ')}</div>
      </Modal>}
    </>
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
