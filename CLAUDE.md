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
- Permisos por rol en `src/lib/domain.js` (`puede`) y en `NAV` de `src/components/Layout.jsx`.
