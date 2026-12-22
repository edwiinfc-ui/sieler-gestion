-- =============================================================
-- Sieler · Gestión — estructura de base de datos para Supabase
-- Ejecutar completo en: Supabase → SQL Editor → New query → Run
-- Se puede ejecutar más de una vez sin problemas.
-- =============================================================

-- 1) Perfiles de usuario (uno por cuenta de Supabase Auth)
create table if not exists public.perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  nombre text,
  rol text not null default 'Pendiente',
  telefono text default '',
  activo boolean not null default false,
  fecha_ingreso date default current_date,
  created_at timestamptz not null default now()
);

-- 2) Registros del sistema (también cotizaciones, fuentes de datos, configuración) (materiales, servicios, proyectos, etc.)
create table if not exists public.registros (
  id text primary key,
  coleccion text not null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
create index if not exists registros_coleccion_idx on public.registros (coleccion);

create or replace function public.tocar_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists registros_updated on public.registros;
create trigger registros_updated before update on public.registros for each row execute function public.tocar_updated_at();

-- 3) Funciones de permisos (security definer para evitar recursión en RLS)
create or replace function public.es_activo() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfiles where id = auth.uid() and activo)
$$;
create or replace function public.es_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfiles where id = auth.uid() and activo and rol = 'Administrador')
$$;

-- 4) Crear el perfil automáticamente al registrarse.
--    La PRIMERA cuenta queda como Administrador activo; las demás esperan aprobación.
create or replace function public.crear_perfil() returns trigger language plpgsql security definer set search_path = public as $$
declare primero boolean;
begin
  select not exists (select 1 from public.perfiles) into primero;
  insert into public.perfiles (id, email, nombre, rol, activo)
  values (new.id, new.email, coalesce(nullif(new.raw_user_meta_data->>'nombre', ''), split_part(new.email, '@', 1)),
          case when primero then 'Administrador' else 'Pendiente' end, primero)
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists al_crear_usuario on auth.users;
create trigger al_crear_usuario after insert on auth.users for each row execute function public.crear_perfil();

-- 5) Seguridad a nivel de fila (RLS)
alter table public.perfiles enable row level security;
alter table public.registros enable row level security;

drop policy if exists perfiles_ver on public.perfiles;
create policy perfiles_ver on public.perfiles for select to authenticated using (public.es_activo() or id = auth.uid());
drop policy if exists perfiles_admin on public.perfiles;
create policy perfiles_admin on public.perfiles for update to authenticated using (public.es_admin()) with check (public.es_admin());

drop policy if exists registros_ver on public.registros;
create policy registros_ver on public.registros for select to authenticated using (public.es_activo());
drop policy if exists registros_crear on public.registros;
create policy registros_crear on public.registros for insert to authenticated with check (public.es_activo());
-- La auditoría no se puede modificar
drop policy if exists registros_editar on public.registros;
create policy registros_editar on public.registros for update to authenticated
  using (public.es_activo() and coleccion <> 'auditoria') with check (public.es_activo() and coleccion <> 'auditoria');
-- Borrar: solo administradores (y cada uno sus dashboards / notificaciones leídas)
drop policy if exists registros_borrar on public.registros;
create policy registros_borrar on public.registros for delete to authenticated
  using (public.es_admin() or (public.es_activo() and coleccion in ('dashboards', 'fuentes_datos', 'notificaciones_leidas')));

-- 6) Archivos (fotos de servicios) en Storage, bucket privado
insert into storage.buckets (id, name, public) values ('archivos', 'archivos', false) on conflict (id) do nothing;
drop policy if exists archivos_ver on storage.objects;
create policy archivos_ver on storage.objects for select to authenticated using (bucket_id = 'archivos' and public.es_activo());
drop policy if exists archivos_subir on storage.objects;
create policy archivos_subir on storage.objects for insert to authenticated with check (bucket_id = 'archivos' and public.es_activo());
drop policy if exists archivos_borrar on storage.objects;
create policy archivos_borrar on storage.objects for delete to authenticated using (bucket_id = 'archivos' and public.es_admin());

-- 7) Tiempo real: los cambios de un usuario aparecen al instante en los demás
do $$ begin
  begin alter publication supabase_realtime add table public.registros; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.perfiles; exception when duplicate_object then null; end;
end $$;

-- 8) Fichaje: hora del servidor en cada marca (no depende del reloj del celular)
create or replace function public.fichaje_hora_servidor() returns trigger language plpgsql as $$
begin
  if new.coleccion = 'fichajes' then
    if tg_op = 'INSERT' then
      new.data = new.data || jsonb_build_object('horaServidor', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));
    elsif old.data ? 'horaServidor' then
      -- la hora del servidor no se puede cambiar después
      new.data = new.data || jsonb_build_object('horaServidor', old.data->'horaServidor');
    end if;
  end if;
  return new;
end $$;
drop trigger if exists registros_fichaje_hora on public.registros;
create trigger registros_fichaje_hora before insert or update on public.registros for each row execute function public.fichaje_hora_servidor();

-- 9) Pantalla de ingreso: la portada (textos y avisos) y la marca se pueden leer sin iniciar sesión.
--    Solo esos dos registros de configuración; todo lo demás sigue protegido.
drop policy if exists registros_portada on public.registros;
create policy registros_portada on public.registros for select to anon, authenticated
  using (coleccion = 'config' and id in ('portada', 'branding'));

-- 10) Recibos de sueldo: datos del sueldo mensual y horario habitual, en el perfil.
alter table public.perfiles add column if not exists salario_mensual numeric;
alter table public.perfiles add column if not exists horario_entrada text not null default '';

-- 11) Recibos de sueldo: seguridad reforzada. Un recibo es información sensible (el sueldo de
--     una persona), así que además del permiso de la app ('recibos', que oculta los botones),
--     lo protegemos también acá por si alguien intentara leer o escribir directo contra la base:
--     - Ver: solo el propio empleado (su `usuarioId`) o un administrador.
--     - Emitir (insertar): solo un administrador.
--     - Editar: un administrador puede todo; el propio empleado solo puede firmar el suyo — el
--       trigger de abajo descarta cualquier otro cambio (montos, período, código, etc.) aunque
--       alguien edite el pedido de guardado a mano.
drop policy if exists registros_ver on public.registros;
create policy registros_ver on public.registros for select to authenticated using (
  public.es_activo() and (coleccion <> 'recibos' or public.es_admin() or (data->>'usuarioId') = auth.uid()::text)
);

drop policy if exists registros_crear on public.registros;
create policy registros_crear on public.registros for insert to authenticated with check (
  public.es_activo() and (coleccion <> 'recibos' or public.es_admin())
);

drop policy if exists registros_editar on public.registros;
create policy registros_editar on public.registros for update to authenticated
  using (public.es_activo() and coleccion <> 'auditoria' and (coleccion <> 'recibos' or public.es_admin() or (data->>'usuarioId') = auth.uid()::text))
  with check (public.es_activo() and coleccion <> 'auditoria' and (coleccion <> 'recibos' or public.es_admin() or (data->>'usuarioId') = auth.uid()::text));

create or replace function public.proteger_recibo() returns trigger language plpgsql as $$
begin
  if new.coleccion = 'recibos' and not public.es_admin() then
    if (old.data->>'usuarioId') is distinct from auth.uid()::text then
      raise exception 'No autorizado para modificar este recibo';
    end if;
    -- Solo se dejan pasar los campos de la firma; todo lo demás vuelve a su valor anterior.
    new.data = old.data || jsonb_build_object(
      'partes', new.data->'partes',
      'estado', case when new.data->>'estado' = 'Firmado' then 'Firmado' else old.data->>'estado' end,
      'fechaFirmado', new.data->'fechaFirmado'
    );
  end if;
  return new;
end $$;
drop trigger if exists registros_proteger_recibo on public.registros;
create trigger registros_proteger_recibo before update on public.registros for each row execute function public.proteger_recibo();
