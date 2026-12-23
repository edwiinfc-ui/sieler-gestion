// Permite que un Administrador cree una cuenta de usuario directamente (sin que la persona se registre sola),
// con una contraseña provisoria que el Administrador define. Usa la service role key (inyectada automáticamente
// por Supabase en todas las Edge Functions) para crear el usuario en auth.users y completar su perfil.
import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

// Nota: devolvemos siempre HTTP 200 (con { ok:false, error } cuando algo falla) para que el cliente
// (supabase-js functions.invoke) reciba siempre el cuerpo JSON sin pelear con el manejo de errores HTTP.
function json(body: unknown) {
  return new Response(JSON.stringify(body), { status: 200, headers: { ...CORS, 'Content-Type': 'application/json' } })
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS })
  if (req.method !== 'POST') return json({ ok: false, error: 'Método no permitido.' })

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return json({ ok: false, error: 'Cuerpo inválido.' })
  }

  const { email, nombre, rol, telefono, password, fechaIngreso, salarioMensual, horarioEntrada } = body || {}

  if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
    return json({ ok: false, error: 'El email no es válido.' })
  }
  if (!nombre || typeof nombre !== 'string' || !nombre.trim()) {
    return json({ ok: false, error: 'El nombre es obligatorio.' })
  }
  if (!rol || typeof rol !== 'string') {
    return json({ ok: false, error: 'Seleccioná un rol.' })
  }
  if (!password || typeof password !== 'string' || password.length < 8) {
    return json({ ok: false, error: 'La contraseña provisoria debe tener al menos 8 caracteres.' })
  }

  const authHeader = req.headers.get('Authorization') || ''
  if (!authHeader) return json({ ok: false, error: 'No autorizado.' })

  const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
  const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!
  const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

  // Cliente con el JWT de quien llama, solo para saber quién es.
  const callerClient = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: authHeader } } })
  const { data: userData, error: userErr } = await callerClient.auth.getUser()
  if (userErr || !userData?.user) return json({ ok: false, error: 'No autorizado.' })

  // Cliente con la service role key (nunca se envía al navegador), para verificar permisos y crear el usuario.
  const admin = createClient(SUPABASE_URL, SERVICE_KEY)

  const { data: callerPerfil, error: perfilErr } = await admin
    .from('perfiles')
    .select('rol, activo')
    .eq('id', userData.user.id)
    .single()

  if (perfilErr || !callerPerfil || callerPerfil.rol !== 'Administrador' || !callerPerfil.activo) {
    return json({ ok: false, error: 'Solo un Administrador activo puede crear usuarios.' })
  }

  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email: email.trim(),
    password,
    email_confirm: true,
    user_metadata: { nombre: nombre.trim() },
  })
  if (createErr) return json({ ok: false, error: createErr.message })

  const nuevoId = created.user.id

  // El trigger crear_perfil() ya insertó una fila en perfiles (rol 'Pendiente', activo false).
  // La completamos con los datos que cargó el Administrador.
  const { error: updErr } = await admin
    .from('perfiles')
    .update({
      nombre: nombre.trim(),
      rol,
      telefono: telefono || '',
      activo: true,
      fecha_ingreso: fechaIngreso || null,
      salario_mensual: salarioMensual === '' || salarioMensual == null ? null : Number(salarioMensual),
      horario_entrada: horarioEntrada || '',
    })
    .eq('id', nuevoId)

  if (updErr) {
    return json({ ok: false, error: 'El usuario se creó pero no se pudo configurar el perfil: ' + updErr.message })
  }

  return json({ ok: true, id: nuevoId })
})
