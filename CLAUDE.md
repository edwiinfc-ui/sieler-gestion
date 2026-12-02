# Sieler · Gestión — instrucciones para Claude

App React + Vite. Datos en Supabase (o modo local si no hay variables). Publicación automática en GitHub Pages con `.github/workflows/deploy.yml` en cada push a `main`.

## Flujo de trabajo acordado con Edwin
1. Los cambios se discuten y se hacen en el chat.
2. Antes de subir: `npm ci && npm run build` sin errores, y probar en navegador (Playwright + /usr/bin/google-chrome) las pantallas tocadas, en escritorio y en celular (390px), tema claro y oscuro.
3. Solo cuando Edwin dice que está decidido/aprobado: commit en español y push a `main` → se publica solo.
4. Cambios grandes o dudosos: rama `cambio/<nombre>` + Pull Request; al hacer merge se publica.
5. Nunca subir claves: las de Supabase van en GitHub Secrets (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).
6. Cambios en la base de datos: agregar SQL idempotente a `supabase/schema.sql` y avisar a Edwin que hay que ejecutarlo.

## Convenciones
- Textos de la interfaz en español rioplatense (Argentina): «vos», ARS, CUIT, ARCA.
- Colores solo con variables CSS de `src/styles.css` (tema claro/oscuro).
- Toda tabla usa `DataTable` (se vuelve tarjetas en celular); formularios con `Field`/`useForm`.
- Todo cambio de datos pasa por `add`/`update`/`remove` de `useApp()` con mensaje de auditoría.
- Permisos: claves en `PERMISOS` (`src/lib/catalogs.js`), editables por rol en Configuración → Roles y permisos. Usar `puede(usuario, 'clave')` y `veTodo(usuario)`; nunca comparar `usuario.rol` salvo 'Administrador'. Cada ítem de `NAV` lleva `perm`.
- Catálogos (categorías, unidades, estados, tipos de servicio, condiciones de venta, roles), reglas y notificaciones son valores "vivos" de `catalogs.js` que `aplicarConfig()` reemplaza con los registros `config` (ids: catalogos, permisos, reglas, notificaciones, branding). Los estados con lógica (Finalizado, Cancelado, etc.) no se pueden borrar.
- Identidad visual "Tablero": sidebar grafito (`--tablero`), acento amarillo (`--acento`), color de marca (`--marca`) configurable, IBM Plex Sans / Condensed. Sin mayúsculas en rótulos, superficies planas con borde.

## Dashboards (BI)
- Fuentes del sistema en `src/lib/bi/fuentes.js` (`BASES`): campos con nombre legible y tipo. Para exponer un dato nuevo, agregarlo ahí.
- Fórmulas: `src/lib/bi/formula.js` (parser propio, sin eval). Agregación/filtros: `src/lib/bi/consulta.js`. Gráficos: `src/components/bi/Grafico.jsx` (recharts, paleta categórica validada claro/oscuro).
- Panel principal: registro `config` id `paneles` → { todos, roles: {Rol: id}, usuarios: {uid: id} }. Prioridad persona → rol → todos.
