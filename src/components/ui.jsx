import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { X, Inbox, Download, FileSpreadsheet, FileText, ChevronDown, ChevronUp, Camera, Trash2, Eraser } from 'lucide-react'
import { TONO } from '../lib/catalogs'
import { exportarCSV, exportarExcel, exportarPDFTabla } from '../lib/export'
import { useApp, useArchivoURL } from '../lib/store'
import { compressImage } from '../lib/utils'

// ---------- Toasts ----------
const ToastCtx = createContext(() => {})
export const useToast = () => useContext(ToastCtx)
export function ToastProvider({ children }) {
  const [list, setList] = useState([])
  const push = (msg, tipo = 'ok') => {
    const id = Math.random()
    setList((l) => [...l, { id, msg, tipo }])
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), 3800)
  }
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts">{list.map((t) => <div key={t.id} className={`toast ${t.tipo === 'error' ? 'error' : ''}`}>{t.msg}</div>)}</div>
    </ToastCtx.Provider>
  )
}

export const Card = ({ children, className = '', pad, ...p }) => <div className={`card ${pad ? 'card-pad' : ''} ${className}`} {...p}>{children}</div>
export const CardHead = ({ title, sub, children }) => (
  <div className="card-head"><div><h3>{title}</h3>{sub && <p>{sub}</p>}</div>{children && <div className="actions">{children}</div>}</div>
)

export function PageHead({ title, desc, crumbs, children }) {
  return (
    <>
      {crumbs && (
        <div className="crumbs">
          {crumbs.map((c, i) => <span key={i}>{c.to ? <Link to={c.to}>{c.label}</Link> : c.label}{i < crumbs.length - 1 ? ' / ' : ''}</span>)}
        </div>
      )}
      <div className="page-head">
        <div><h1>{title}</h1>{desc && <p>{desc}</p>}</div>
        {children && <div className="actions">{children}</div>}
      </div>
    </>
  )
}

export const Badge = ({ children, tone }) => <span className={`badge t-${tone || TONO[children] || 'neutral'}`}>{children}</span>

export function Btn({ children, variant = '', size = '', icon: Icon, to, ...p }) {
  const cls = `btn ${variant} ${size}`
  if (to) return <Link to={to} className={cls}>{Icon && <Icon />}{children}</Link>
  return <button type="button" className={cls} {...p}>{Icon && <Icon />}{children}</button>
}

export function Field({ label, req, hint, err, children, className = '' }) {
  return (
    <div className={`field ${className}`}>
      {label && <label>{label}{req && <span className="req">*</span>}</label>}
      {children}
      {err ? <span className="err">{err}</span> : hint ? <span className="hint">{hint}</span> : null}
    </div>
  )
}
// Un campo con valor undefined/null se muestra vacío (evita que React lo trate como "no controlado"
// cuando se edita un registro viejo al que le falta ese dato)
const sinNulos = (p) => ('value' in p && p.value == null ? { ...p, value: '' } : p)
export const Input = ({ invalid, className = '', ...p }) => <input className={`input ${invalid ? 'invalid' : ''} ${className}`} {...sinNulos(p)} />
export const Textarea = ({ invalid, ...p }) => <textarea className={`textarea ${invalid ? 'invalid' : ''}`} {...sinNulos(p)} />
export function Select({ options = [], placeholder, invalid, className = '', ...p }) {
  return (
    <select className={`select ${invalid ? 'invalid' : ''} ${className}`} {...sinNulos(p)}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => typeof o === 'object' ? <option key={o.value} value={o.value}>{o.label}</option> : <option key={o} value={o}>{o}</option>)}
    </select>
  )
}

export function Empty({ children, icon: Icon = Inbox }) {
  return <div className="empty"><Icon /><div>{children}</div></div>
}

export function Kpi({ label, value, sub, tone = '', to }) {
  const nav = useNavigate()
  return (
    <Card className={`kpi ${tone}`} style={to ? { cursor: 'pointer' } : undefined} onClick={to ? () => nav(to) : undefined}>
      <div className="lbl">{label}</div><div className="val mono">{value}</div>{sub && <div className="sub">{sub}</div>}
    </Card>
  )
}

export function Modal({ title, onClose, children, footer, size = '' }) {
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && onClose?.()
    document.addEventListener('keydown', h)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', h); document.body.style.overflow = '' }
  }, [onClose])
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`modal ${size}`} role="dialog" aria-modal="true">
        <div className="modal-head"><h3>{title}</h3><button className="icon-btn" style={{ marginLeft: 'auto', width: 32, height: 32 }} onClick={onClose} aria-label="Cerrar"><X /></button></div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  )
}

// Confirmación con motivo opcional
export function Confirm({ title, text, onCancel, onOk, okLabel = 'Confirmar', danger, pedirMotivo }) {
  const [motivo, setMotivo] = useState('')
  return (
    <Modal title={title} onClose={onCancel} footer={<>
      <Btn onClick={onCancel}>Volver</Btn>
      <Btn variant={danger ? 'danger' : 'primary'} disabled={pedirMotivo && !motivo.trim()} onClick={() => onOk(motivo)}>{okLabel}</Btn>
    </>}>
      <p style={{ marginTop: 0 }}>{text}</p>
      {pedirMotivo && <Field label={pedirMotivo} req><Textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} autoFocus /></Field>}
    </Modal>
  )
}

// ---------- Tabla con orden, responsive y exportación ----------
// columns: [{ key, label, render(row), value(row) (para ordenar/exportar), primary, right, sortable }]
export function DataTable({ rows, columns, onRow, empty = 'Sin registros.', exportTitle, initialSort }) {
  const { empresa } = useApp()
  const [sort, setSort] = useState(initialSort || null)
  const [limit, setLimit] = useState(50)
  const sorted = useMemo(() => {
    if (!sort) return rows
    const col = columns.find((c) => c.key === sort.key)
    if (!col) return rows
    const val = col.value || ((r) => r[col.key])
    return [...rows].sort((a, b) => {
      const x = val(a), y = val(b)
      const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), 'es', { numeric: true })
      return sort.dir === 'asc' ? r : -r
    })
  }, [rows, sort, columns])
  const visibles = sorted.slice(0, limit)
  const expCols = columns.filter((c) => !c.noExport && c.label)
  return (
    <>
      {exportTitle && rows.length > 0 && (
        <div className="row no-print" style={{ padding: '10px 14px', borderBottom: '1px solid var(--border)', justifyContent: 'flex-end' }}>
          <span className="muted small grow">{rows.length} registro{rows.length !== 1 ? 's' : ''}</span>
          <Btn size="sm" icon={Download} onClick={() => exportarCSV(exportTitle, sorted, expCols)}>CSV</Btn>
          <Btn size="sm" icon={FileSpreadsheet} onClick={() => exportarExcel(exportTitle, sorted, expCols)}>Excel</Btn>
          <Btn size="sm" icon={FileText} onClick={() => exportarPDFTabla(empresa, exportTitle, sorted, expCols)}>PDF</Btn>
        </div>
      )}
      {rows.length === 0 ? <Empty>{empty}</Empty> : (
        <div className="table-wrap">
          <table className="table responsive">
            <thead><tr>{columns.map((c) => (
              <th key={c.key} className={`${c.right ? 'right' : ''} ${c.sortable !== false && c.label ? 'sortable' : ''}`}
                onClick={() => c.sortable !== false && c.label && setSort((s) => ({ key: c.key, dir: s?.key === c.key && s.dir === 'asc' ? 'desc' : 'asc' }))}>
                {c.label}{sort?.key === c.key && (sort.dir === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />)}
              </th>))}</tr></thead>
            <tbody>
              {visibles.map((r) => (
                <tr key={r.id} className={onRow ? 'click' : ''} onClick={onRow ? () => onRow(r) : undefined}>
                  {columns.map((c) => (
                    <td key={c.key} data-label={c.label} className={`${c.right ? 'right mono' : ''} ${c.primary ? 'primary' : ''} ${c.acts ? 'acts' : ''}`}>
                      {c.render ? c.render(r) : (c.value ? c.value(r) : r[c.key]) ?? '—'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {sorted.length > limit && <div style={{ padding: 12, textAlign: 'center' }}><Btn size="sm" onClick={() => setLimit((l) => l + 100)}>Mostrar más ({sorted.length - limit})</Btn></div>}
        </div>
      )}
    </>
  )
}

// ---------- Formulario genérico ----------
export function useForm(initial) {
  const [v, setV] = useState(initial)
  const [errs, setErrs] = useState({})
  const set = (k) => (e) => {
    const val = e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e
    setV((s) => ({ ...s, [k]: val }))
    setErrs((s) => ({ ...s, [k]: undefined }))
  }
  const validar = (reglas) => {
    const e = {}
    for (const [k, msg] of Object.entries(reglas)) {
      const val = v[k]
      if (val === undefined || val === null || String(val).trim() === '') e[k] = msg
    }
    setErrs(e)
    return Object.keys(e).length === 0
  }
  return { v, setV, set, errs, setErrs, validar }
}

// ---------- Firma ----------
export function SignaturePad({ onChange }) {
  const ref = useRef(null)
  const drawing = useRef(false)
  const vacio = useRef(true)
  useEffect(() => {
    const c = ref.current
    const ratio = window.devicePixelRatio || 1
    c.width = c.offsetWidth * ratio
    c.height = c.offsetHeight * ratio
    const ctx = c.getContext('2d')
    ctx.scale(ratio, ratio)
    ctx.lineWidth = 2.2
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#111'
  }, [])
  const pos = (e) => { const r = ref.current.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
  const down = (e) => { e.preventDefault(); ref.current.setPointerCapture(e.pointerId); drawing.current = true; const ctx = ref.current.getContext('2d'); ctx.beginPath(); ctx.moveTo(...pos(e)) }
  const move = (e) => { if (!drawing.current) return; const ctx = ref.current.getContext('2d'); ctx.lineTo(...pos(e)); ctx.stroke(); vacio.current = false }
  const up = () => { if (!drawing.current) return; drawing.current = false; onChange?.(vacio.current ? null : ref.current.toDataURL('image/png')) }
  const limpiar = () => { const c = ref.current; c.getContext('2d').clearRect(0, 0, c.width, c.height); vacio.current = true; onChange?.(null) }
  return (
    <div>
      <div className="sig-wrap">
        <canvas ref={ref} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up} />
        <div className="sig-line" />
      </div>
      <div className="row" style={{ marginTop: 6 }}>
        <span className="muted small grow">Firme con el dedo o el mouse dentro del recuadro.</span>
        <Btn size="sm" variant="ghost" icon={Eraser} onClick={limpiar}>Borrar</Btn>
      </div>
    </div>
  )
}

// ---------- Fotos ----------
export function StoredImg({ src, alt = '', ...p }) {
  const url = useArchivoURL(src)
  return url ? <img src={url} alt={alt} {...p} /> : <div className="muted small" style={{ padding: 8 }}>Cargando…</div>
}

export function PhotoInput({ value = [], onChange, carpeta = 'fotos', disabled }) {
  const { subirArchivo } = useApp()
  const toast = useToast()
  const [subiendo, setSubiendo] = useState(0)
  const [ver, setVer] = useState(null)
  const elegir = async (e) => {
    const files = [...e.target.files]
    e.target.value = ''
    setSubiendo(files.length)
    const nuevos = []
    for (const f of files) {
      try {
        const blob = await compressImage(f, 1280, 0.72)
        nuevos.push(await subirArchivo(blob, carpeta))
      } catch (err) {
        toast('No se pudo subir una foto: ' + err.message, 'error')
      }
      setSubiendo((n) => n - 1)
    }
    onChange([...value, ...nuevos])
  }
  return (
    <>
      <div className="photos">
        {value.map((f, i) => (
          <div className="photo" key={f.slice(-24) + i}>
            <StoredImg src={f} onClick={() => setVer(f)} style={{ cursor: 'zoom-in' }} />
            {!disabled && <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label="Quitar foto"><Trash2 size={14} /></button>}
          </div>
        ))}
        {subiendo > 0 && <div className="photo-add">Subiendo {subiendo}…</div>}
        {!disabled && (
          <label className="photo-add">
            <div><Camera />Agregar foto</div>
            <input type="file" accept="image/*" capture="environment" multiple hidden onChange={elegir} />
          </label>
        )}
      </div>
      {ver && <Modal title="Foto" size="lg" onClose={() => setVer(null)}><StoredImg src={ver} style={{ width: '100%', borderRadius: 10 }} /></Modal>}
    </>
  )
}

// ---------- Gráficos simples ----------
export function Bars({ data, format = (v) => v, color }) {
  const max = Math.max(1, ...data.map((d) => d.value))
  if (!data.length || data.every((d) => !d.value)) return <Empty>Sin datos para mostrar todavía.</Empty>
  return (
    <div className="bars">
      {data.map((d) => (
        <div className="bar-row" key={d.label}>
          <span title={d.label} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.label}</span>
          <div className="bar-track"><div className="bar-fill" style={{ width: `${(d.value / max) * 100}%`, background: d.color || color }} /></div>
          <span className="mono small">{format(d.value)}</span>
        </div>
      ))}
    </div>
  )
}

const TONE_COLOR = { good: 'var(--good)', warning: 'var(--warning)', critical: 'var(--critical)', info: 'var(--info)', neutral: 'var(--neutral)' }
export function Donut({ data }) {
  const total = data.reduce((a, d) => a + d.value, 0)
  if (!total) return <Empty>Sin datos para mostrar todavía.</Empty>
  let acc = 0
  const R = 52, C = 2 * Math.PI * R
  return (
    <div className="row" style={{ gap: 22, flexWrap: 'nowrap' }}>
      <svg width="130" height="130" viewBox="0 0 130 130" style={{ flexShrink: 0 }}>
        <circle cx="65" cy="65" r={R} fill="none" stroke="var(--surface-3)" strokeWidth="16" />
        {data.filter((d) => d.value).map((d) => {
          const len = (d.value / total) * C
          const el = <circle key={d.label} cx="65" cy="65" r={R} fill="none" stroke={d.color || TONE_COLOR[TONO[d.label]] || 'var(--brand)'} strokeWidth="16" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-acc} transform="rotate(-90 65 65)" />
          acc += len
          return el
        })}
        <text x="65" y="70" textAnchor="middle" fontSize="20" fontWeight="700" fill="var(--text)">{total}</text>
      </svg>
      <div className="donut-legend">
        {data.filter((d) => d.value).map((d) => <div key={d.label}><span className="legend-dot" style={{ background: d.color || TONE_COLOR[TONO[d.label]] || 'var(--brand)' }} />{d.label}: <b>{d.value}</b></div>)}
      </div>
    </div>
  )
}
