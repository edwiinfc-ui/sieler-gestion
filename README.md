# Sieler · Gestión — v2

Sistema de gestión operativa para **Sieler Servicios Integrales**: inventario, proyectos, servicios técnicos con fotos y firma del cliente, solicitudes de materiales, patrimonio (herramientas), clientes, proveedores, facturación, contratos con firma digital, dashboards, informes, alertas y auditoría.

**Novedades de la v2**
- 💾 **Datos guardados de verdad**: con Supabase (nube, multiusuario, tiempo real) o en modo local (navegador).
- 🔐 **Login y roles**: Administrador, Gestor, Responsable de inventario y Técnico. Cada uno ve solo lo que le corresponde.
- 📱 **Pensado para celular**: menú inferior, tablas que se convierten en tarjetas, fotos con la cámara, firma con el dedo. Se puede instalar como app («Agregar a pantalla de inicio»).
- 🌗 **Tema claro y oscuro**: automático según el dispositivo o elegido a mano.
- Stock calculado a partir de los movimientos (entradas, salidas, devoluciones, ajustes y reservas).
- Exportación de cualquier listado a PDF, Excel y CSV; constancias de servicio y contratos en PDF.

## Estructura

```
src/
  main.jsx           rutas y arranque
  styles.css         estilos + tema claro/oscuro + diseño para celular
  lib/               datos (store), Supabase, permisos, catálogos, exportación
  components/        interfaz común (tablas, formularios, firma, fotos, menú)
  pages/             pantallas por módulo
supabase/schema.sql  estructura de la base de datos (ejecutar una vez en Supabase)
legacy/v1.html       versión anterior (prototipo), como referencia
```

## Publicación

Cada `push` a `main` se publica solo en **GitHub Pages** (workflow `.github/workflows/deploy.yml`).
Una sola vez: **Settings → Pages → Source: GitHub Actions**.
Dirección: `https://edwiinfc-ui.github.io/sieler-gestion/`

También funciona en Netlify (ya está `netlify.toml`).

## Conectar Supabase

1. Crear un proyecto en [supabase.com](https://supabase.com).
2. **SQL Editor** → pegar `supabase/schema.sql` → **Run**.
3. **Project Settings → API**: copiar *Project URL* y la clave *anon public*.
4. En GitHub: **Settings → Secrets and variables → Actions → New repository secret**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. **Actions → Publicar en GitHub Pages → Run workflow** (o hacer cualquier push).
6. En Supabase → **Authentication → URL Configuration**: poner la dirección de la app en *Site URL*.
7. Entrar a la app → **Crear cuenta**. La primera cuenta queda como Administrador; las demás se habilitan desde *Usuarios*.

La clave *anon* es pública por diseño: la seguridad la dan las reglas RLS de `schema.sql`.
Sin esas variables la app funciona en **modo local** (datos solo en el navegador).

## Desarrollo

```bash
npm install
cp .env.example .env.local   # opcional, para usar Supabase
npm run dev
```
