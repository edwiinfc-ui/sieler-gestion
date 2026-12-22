export const uid = (p = '') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

export const hoy = () => {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
export const ahoraISO = () => new Date().toISOString()

export const fmtMoney = (n, moneda = 'ARS') =>
  `${moneda} ${Number(n || 0).toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`
export const fmtNum = (n) => Number(n || 0).toLocaleString('es-AR', { maximumFractionDigits: 2 })
export const fmtDate = (s) => {
  if (!s) return '—'
  const [y, m, d] = String(s).slice(0, 10).split('-')
  return d && m && y ? `${d}/${m}/${y}` : s
}
export const fmtDateTime = (s) => {
  if (!s) return '—'
  const d = new Date(s)
  return d.toLocaleString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
export const matches = (q, ...vals) => {
  const n = norm(q).trim()
  if (!n) return true
  return vals.some((v) => norm(v).includes(n))
}

export function nextCode(items, prefix, field = 'codigo', pad = 4) {
  let max = 0
  for (const it of items) {
    const m = String(it[field] || '').match(/(\d+)$/)
    if (m && String(it[field]).startsWith(prefix)) max = Math.max(max, Number(m[1]))
  }
  return `${prefix}${String(max + 1).padStart(pad, '0')}`
}

export const diasEntre = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000)

export function slug(s) {
  return norm(s || 'archivo').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
}

// Comprime una imagen (File/Blob) a JPEG con lado mayor maxSide
export function compressImage(file, maxSide = 1600, quality = 0.75) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      const s = Math.min(1, maxSide / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * s)
      c.height = Math.round(img.height * s)
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      c.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo procesar la imagen'))), 'image/jpeg', quality)
    }
    img.onerror = () => reject(new Error('Archivo de imagen inválido'))
    img.src = url
  })
}

export const blobToDataURL = (blob) =>
  new Promise((res, rej) => {
    const r = new FileReader()
    r.onload = () => res(r.result)
    r.onerror = rej
    r.readAsDataURL(blob)
  })

// ---------- Validaciones ----------
// CUIT/CUIL argentino: 11 dígitos con dígito verificador (módulo 11)
export function cuitValido(c) {
  const d = String(c || '').replace(/\D/g, '')
  if (d.length !== 11) return false
  const m = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2]
  let s = 0
  for (let i = 0; i < 10; i++) s += m[i] * Number(d[i])
  let v = 11 - (s % 11)
  if (v === 11) v = 0
  if (v === 10) v = 9
  return v === Number(d[10])
}
export const emailValido = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e || '').trim())

// Revisa campos numéricos. reglas: { campo: { min, max, mayorQue, entero, req, msg } }
// Devuelve un objeto { campo: mensaje } o null si está todo bien.
export function erroresNumeros(v, reglas) {
  const e = {}
  for (const [k, r] of Object.entries(reglas)) {
    const x = v[k]
    if (x === '' || x === null || x === undefined) { if (r.req) e[k] = r.msg || 'Completá este campo.'; continue }
    const n = Number(x)
    if (!Number.isFinite(n)) e[k] = 'Tiene que ser un número.'
    else if (r.mayorQue !== undefined && n <= r.mayorQue) e[k] = r.msg || `Tiene que ser mayor que ${r.mayorQue}.`
    else if (r.min !== undefined && n < r.min) e[k] = r.msg || `No puede ser menor que ${r.min}.`
    else if (r.max !== undefined && n > r.max) e[k] = r.msg || `No puede ser mayor que ${r.max}.`
    else if (r.entero && !Number.isInteger(n)) e[k] = 'Tiene que ser un número entero.'
  }
  return Object.keys(e).length ? e : null
}
