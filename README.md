# Sieler · Gestión — Servicios Integrales

Sistema de gestión para **Sieler Servicios Integrales**: inventario, patrimonio, proyectos, servicios, clientes, facturación, contratos con firma digital, dashboards personalizados y exportación a PDF.

## Estructura

```
index.html     → la aplicación completa (un solo archivo, sin dependencias)
netlify.toml   → configuración para publicar en Netlify
.nojekyll      → necesario para publicar en GitHub Pages
.gitignore     → archivos que no se suben
```

## Publicar

### Opción 1 — GitHub Pages (gratis)
1. En el repositorio: **Settings → Pages**.
2. En *Build and deployment*, Source: **Deploy from a branch**.
3. Branch: **main**, carpeta **/ (root)** → **Save**.
4. En 1–2 minutos queda en: `https://edwiinfc-ui.github.io/sieler-gestion/`

### Opción 2 — Netlify (gratis)
1. En Netlify: **Add new site → Import an existing project → GitHub**.
2. Elegir `sieler-gestion`. No hace falta comando de build; la carpeta de publicación es la raíz (ya está en `netlify.toml`).
3. Cada cambio que se suba a `main` se publica automáticamente.

## Abrir en local
Basta con abrir `index.html` en el navegador.

## Nota importante
Esta versión es un **prototipo**: los datos se guardan en la memoria del navegador mientras la página está abierta y se pierden al recargar. Para uso real hace falta conectar una base de datos (por ejemplo Supabase o Firebase).
