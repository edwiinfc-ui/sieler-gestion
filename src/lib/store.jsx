import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { supabase, MODO, BUCKET } from './supabase'
import { EMPRESA_DEFAULT, BRANDING_DEFAULT, aplicarConfig } from './catalogs'
import { uid, ahoraISO, hoy, blobToDataURL } from './utils'

export const COLECCIONES = [
  'materiales', 'movimientos', 'reservas', 'proyectos', 'servicios', 'solicitudes',
  'herramientas', 'prestamos', 'clientes', 'proveedores', 'comprobantes', 'documentos', 'cotizaciones',
  'fichajes', 'solicitudes_fichaje', 'recibos', 'dashboards', 'fuentes_datos', 'auditoria', 'config', 'notificaciones_leidas',
]
const LOCAL_KEY = 'sieler.datos.v2'
const LOCAL_USER = 'sieler.usuarioLocal'

const vacio = () => Object.fromEntries([...COLECCIONES, 'usuarios'].map((c) => [c, []]))

function cargarLocal() {
  try {
    const raw = localStorage.getItem(LOCAL_KEY)
    const d = raw ? JSON.parse(raw) : null
    const base = vacio()
    if (d) for (const k of Object.keys(base)) base[k] = Array.isArray(d[k]) ? d[k] : []
    if (!base.usuarios.length) {
      base.usuarios = [{ id: 'u1', nombre: 'Administrador', email: EMPRESA_DEFAULT.email, rol: 'Administrador', telefono: EMPRESA_DEFAULT.telefono, fechaIngreso: hoy(), activo: true }]
    }
    return base
  } catch {
    return vacio()
  }
}

const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)

export function AppProvider({ children }) {
  const [data, setData] = useState(() => (MODO === 'local' ? cargarLocal() : vacio()))
  const [estado, setEstado] = useState(MODO === 'local' ? 'listo' : 'iniciando') // iniciando | sin-sesion | pendiente | cargando | listo | error
  const [error, setError] = useState('')
  const [session, setSession] = useState(null)
  const [perfil, setPerfil] = useState(null)
  const [recuperando, setRecuperando] = useState(false)
  const [localUserId, setLocalUserId] = useState(() => localStorage.getItem(LOCAL_USER) || '')
  const dataRef = useRef(data)
  dataRef.current = data

  // ---------- Persistencia local ----------
  useEffect(() => {
    if (MODO !== 'local') return
    const t = setTimeout(() => {
      try {
        localStorage.setItem(LOCAL_KEY, JSON.stringify(data))
      } catch (e) {
        setError('El almacenamiento local del navegador está lleno. Conectá Supabase para guardar sin límite.')
      }
    }, 250)
    return () => clearTimeout(t)
  }, [data])

  // ---------- Sesión en la nube ----------
  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data: s }) => {
      setSession(s.session)
      if (!s.session) setEstado('sin-sesion')
    })
    const { data: sub } = supabase.auth.onAuthStateChange((ev, s) => {
      if (ev === 'PASSWORD_RECOVERY') setRecuperando(true)
      setSession(s)
      if (!s) {
        setPerfil(null)
        setData(vacio())
        setEstado('sin-sesion')
      }
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  const cargarNube = useCallback(async () => {
    setEstado('cargando')
    try {
      const uidActual = (await supabase.auth.getUser()).data.user?.id
      const { data: perfiles, error: e1 } = await supabase.from('perfiles').select('*').order('nombre')
      if (e1) throw e1
      const mio = perfiles.find((p) => p.id === uidActual)
      setPerfil(mio || null)
      if (!mio || !mio.activo) {
        setEstado('pendiente')
        return
      }
      const filas = []
      for (let desde = 0; ; desde += 1000) {
        const { data: lote, error: e2 } = await supabase.from('registros').select('id,coleccion,data').range(desde, desde + 999)
        if (e2) throw e2
        filas.push(...lote)
        if (lote.length < 1000) break
      }
      const d = vacio()
      for (const f of filas) if (d[f.coleccion]) d[f.coleccion].push({ ...f.data, id: f.id })
      d.usuarios = perfiles.map(perfilAUsuario)
      setData(d)
      setEstado('listo')
    } catch (e) {
      setError(e.message || String(e))
      setEstado('error')
    }
  }, [])

  useEffect(() => {
    if (supabase && session) cargarNube()
  }, [session?.user?.id]) // eslint-disable-line

  // Tiempo real: cambios de otros usuarios
  useEffect(() => {
    if (!supabase || estado !== 'listo') return
    const ch = supabase
      .channel('registros-cambios')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'registros' }, (p) => {
        setData((d) => {
          const fila = p.new && p.new.id ? p.new : p.old
          const col = fila?.coleccion || Object.keys(d).find((k) => d[k].some((r) => r.id === fila?.id))
          if (!col || !d[col]) return d
          const resto = d[col].filter((r) => r.id !== fila.id)
          if (p.eventType === 'DELETE') return { ...d, [col]: resto }
          return { ...d, [col]: [...resto, { ...p.new.data, id: p.new.id }] }
        })
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'perfiles' }, async () => {
        const { data: perfiles } = await supabase.from('perfiles').select('*').order('nombre')
        if (perfiles) setData((d) => ({ ...d, usuarios: perfiles.map(perfilAUsuario) }))
      })
      .subscribe()
    return () => supabase.removeChannel(ch)
  }, [estado])

  // ---------- Usuario actual ----------
  const usuario = useMemo(() => {
    if (MODO === 'local') return data.usuarios.find((u) => u.id === localUserId && u.activo) || null
    return perfil ? perfilAUsuario(perfil) : null
  }, [data.usuarios, localUserId, perfil])

  // ---------- Escritura ----------
  const escribirNube = async (col, rec) => {
    if (!supabase) return
    const { id, ...resto } = rec
    const { error: e } = await supabase.from('registros').upsert({ id, coleccion: col, data: resto, updated_by: session?.user?.id })
    if (e) setError('No se pudo guardar en la nube: ' + e.message)
  }

  const auditar = useCallback((accion, entidad, detalle = '') => {
    const u = usuario
    const rec = { id: uid('au'), fecha: ahoraISO(), usuarioId: u?.id || null, usuarioNombre: u?.nombre || 'Sistema', accion, entidad, detalle }
    setData((d) => ({ ...d, auditoria: [...d.auditoria, rec] }))
    escribirNube('auditoria', rec)
  }, [usuario, session]) // eslint-disable-line

  const add = useCallback((col, obj, audit) => {
    const rec = { id: obj.id || uid(col.slice(0, 3)), creadoEn: ahoraISO(), creadoPor: usuario?.id || null, ...obj }
    setData((d) => ({ ...d, [col]: [...d[col], rec] }))
    escribirNube(col, rec)
    if (audit) auditar(audit, `${col}:${rec.codigo || rec.id}`)
    return rec
  }, [usuario, auditar]) // eslint-disable-line

  const update = useCallback((col, id, patch, audit, detalle) => {
    const actual = dataRef.current[col].find((r) => r.id === id)
    if (!actual) return null
    const rec = { ...actual, ...(typeof patch === 'function' ? patch(actual) : patch), actualizadoEn: ahoraISO() }
    setData((d) => ({ ...d, [col]: d[col].map((r) => (r.id === id ? rec : r)) }))
    escribirNube(col, rec)
    if (audit) auditar(audit, `${col}:${rec.codigo || rec.id}`, detalle)
    return rec
  }, [auditar]) // eslint-disable-line

  const remove = useCallback(async (col, id, audit) => {
    const actual = dataRef.current[col].find((r) => r.id === id)
    setData((d) => ({ ...d, [col]: d[col].filter((r) => r.id !== id) }))
    if (supabase) {
      const { error: e } = await supabase.from('registros').delete().eq('id', id)
      if (e) setError('No se pudo eliminar: ' + e.message)
    }
    if (audit) auditar(audit, `${col}:${actual?.codigo || id}`)
  }, [auditar])

  // Usuarios (local: colección; nube: tabla perfiles)
  const guardarUsuario = useCallback(async (u, audit) => {
    if (MODO === 'local') {
      if (u.id && dataRef.current.usuarios.some((x) => x.id === u.id)) {
        setData((d) => ({ ...d, usuarios: d.usuarios.map((x) => (x.id === u.id ? { ...x, ...u } : x)) }))
      } else {
        setData((d) => ({ ...d, usuarios: [...d.usuarios, { ...u, id: uid('u') }] }))
      }
    } else {
      const { error: e } = await supabase.from('perfiles').update({
        nombre: u.nombre, rol: u.rol, telefono: u.telefono || '', activo: !!u.activo, fecha_ingreso: u.fechaIngreso || null,
        salario_mensual: u.salarioMensual === '' || u.salarioMensual == null ? null : Number(u.salarioMensual),
        horario_entrada: u.horarioEntrada || '',
      }).eq('id', u.id)
      if (e) {
        setError('No se pudo guardar el usuario: ' + e.message)
        return false
      }
      setData((d) => ({ ...d, usuarios: d.usuarios.map((x) => (x.id === u.id ? { ...x, ...u } : x)) }))
    }
    if (audit) auditar(audit, `usuario:${u.email || u.nombre}`)
    return true
  }, [auditar])

  // Crea una cuenta nueva directamente desde Administración (solo nube), con contraseña provisoria.
  const crearUsuarioAdmin = useCallback(async (u) => {
    if (!supabase) return { ok: false, error: 'No disponible en modo local.' }
    const { data: resp, error: e } = await supabase.functions.invoke('crear-usuario', {
      body: {
        email: u.email, nombre: u.nombre, rol: u.rol, telefono: u.telefono || '', password: u.password,
        fechaIngreso: u.fechaIngreso || null,
        salarioMensual: u.salarioMensual === '' || u.salarioMensual == null ? null : Number(u.salarioMensual),
        horarioEntrada: u.horarioEntrada || '',
      },
    })
    if (e || !resp?.ok) return { ok: false, error: resp?.error || e?.message || 'No se pudo crear el usuario.' }
    const { data: perfiles } = await supabase.from('perfiles').select('*').order('nombre')
    if (perfiles) setData((d) => ({ ...d, usuarios: perfiles.map(perfilAUsuario) }))
    auditar('Alta de usuario (creada por Administrador)', `usuario:${u.email}`)
    return { ok: true }
  }, [auditar])

  // ---------- Archivos (fotos) ----------
  const subirArchivo = useCallback(async (blob, carpeta = 'fotos') => {
    if (!supabase) return blobToDataURL(blob)
    const path = `${carpeta}/${uid()}.jpg`
    const { error: e } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: blob.type || 'image/jpeg' })
    if (e) throw e
    return 'sb:' + path
  }, [])

  // ---------- Configuración (catálogos, permisos, reglas, notificaciones, marca) ----------
  const cfgDe = (id) => data.config.find((c) => c.id === id)
  const versionCfg = useMemo(() => {
    const quitar = (o) => { if (!o) return {}; const { id, creadoEn, creadoPor, actualizadoEn, ...r } = o; return r }
    aplicarConfig({ catalogos: quitar(cfgDe('catalogos')), permisos: quitar(cfgDe('permisos')), reglas: quitar(cfgDe('reglas')), notificaciones: quitar(cfgDe('notificaciones')) })
    return Math.random()
  }, [data.config]) // eslint-disable-line
  const branding = useMemo(() => ({ ...BRANDING_DEFAULT, ...(cfgDe('branding') || {}) }), [data.config]) // eslint-disable-line
  useEffect(() => {
    const r = document.documentElement.style
    if (branding.color) r.setProperty('--marca', branding.color); else r.removeProperty('--marca')
    if (branding.acento) r.setProperty('--acento', branding.acento); else r.removeProperty('--acento')
    document.title = `${branding.nombre} · ${branding.subtitulo || 'Gestión'}`
  }, [branding])
  const guardarConfig = useCallback((id, valor, audit) => {
    const actual = dataRef.current.config.find((c) => c.id === id)
    if (actual) {
      const rec = { ...valor, id, actualizadoEn: ahoraISO() }
      setData((d) => ({ ...d, config: d.config.map((r) => (r.id === id ? rec : r)) }))
      escribirNube('config', rec)
      if (audit) auditar(audit, `config:${id}`)
    } else add('config', { ...valor, id }, audit)
  }, [add, auditar]) // eslint-disable-line

  // ---------- Config empresa ----------
  const empresa = useMemo(() => ({ ...EMPRESA_DEFAULT, ...(data.config.find((c) => c.id === 'empresa') || {}) }), [data.config])
  const guardarEmpresa = useCallback((patch) => {
    const actual = dataRef.current.config.find((c) => c.id === 'empresa')
    if (actual) update('config', 'empresa', patch, 'Actualización de datos de la empresa')
    else add('config', { id: 'empresa', ...EMPRESA_DEFAULT, ...patch }, 'Actualización de datos de la empresa')
  }, [add, update])

  // ---------- Sesión ----------
  const loginLocal = (id) => {
    localStorage.setItem(LOCAL_USER, id)
    setLocalUserId(id)
  }
  const logout = async () => {
    if (supabase) await supabase.auth.signOut()
    localStorage.removeItem(LOCAL_USER)
    setLocalUserId('')
  }

  const importarLocal = (json) => {
    const base = vacio()
    for (const k of Object.keys(base)) base[k] = Array.isArray(json[k]) ? json[k] : []
    if (MODO === 'local') {
      if (!base.usuarios.length) base.usuarios = dataRef.current.usuarios
      setData(base)
    } else {
      // Subir a la nube todo menos usuarios
      const filas = []
      for (const c of COLECCIONES) for (const r of base[c]) { const { id, ...resto } = r; filas.push({ id, coleccion: c, data: resto }) }
      return supabase.from('registros').upsert(filas).then(({ error: e }) => { if (e) throw e; return cargarNube() })
    }
  }

  const value = {
    modo: MODO, estado, recuperando, setRecuperando, error, setError, data, usuario, perfil, session, empresa,
    add, update, remove, auditar, guardarUsuario, crearUsuarioAdmin, subirArchivo, guardarEmpresa, guardarConfig, branding, versionCfg,
    loginLocal, logout, recargar: cargarNube, importarLocal,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

function perfilAUsuario(p) {
  return {
    id: p.id, nombre: p.nombre || p.email, email: p.email, rol: p.rol, telefono: p.telefono, activo: p.activo, fechaIngreso: p.fecha_ingreso,
    salarioMensual: p.salario_mensual ?? null, horarioEntrada: p.horario_entrada || '',
  }
}

// Hook auxiliar para mostrar imágenes guardadas (dataURL o archivo en Supabase Storage)
const urlCache = new Map()
export function useArchivoURL(ref) {
  const [url, setUrl] = useState(() => (ref && !ref.startsWith('sb:') ? ref : urlCache.get(ref) || ''))
  useEffect(() => {
    if (!ref) return setUrl('')
    if (!ref.startsWith('sb:')) return setUrl(ref)
    if (urlCache.has(ref)) return setUrl(urlCache.get(ref))
    supabase.storage.from(BUCKET).createSignedUrl(ref.slice(3), 3600).then(({ data }) => {
      if (data?.signedUrl) {
        urlCache.set(ref, data.signedUrl)
        setUrl(data.signedUrl)
      }
    })
  }, [ref])
  return url
}

export async function archivoADataURL(ref) {
  if (!ref) return null
  if (!ref.startsWith('sb:')) return ref
  const { data } = await supabase.storage.from(BUCKET).download(ref.slice(3))
  return data ? blobToDataURL(data) : null
}
