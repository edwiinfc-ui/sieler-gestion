import { useEffect, useState } from 'react'

// Abertura animada de Sieler. Continúa la pantalla de apertura del celular (fondo blanco con el
// símbolo al centro): el losango se arma, las dos piezas de la S entran, se encienden trazas de
// circuito con pulsos y aparece el nombre. Se muestra una vez por sesión y se puede saltear tocando.
export function SimboloAnimado({ size = 132 }) {
  return (
    <svg className="intro-simbolo" width={size} height={size} viewBox="-10 -10 68 68" aria-hidden="true">
      <g transform="rotate(45 24 24)">
        <rect className="intro-rombo" width="48" height="48" rx="5" fill="#505050" />
        <polygon className="intro-pieza a" points="7,7 14,7 14,34 20,34 20,28 28,28 28,41 7,41" fill="#3684bf" />
        <polygon className="intro-pieza b" points="41,41 34,41 34,14 28,14 28,20 20,20 20,7 41,7" fill="#3684bf" />
      </g>
    </svg>
  )
}

function Trazas() {
  const d = [
    'M 180 90 H 120 q -12 0 -12 -12 V 40 q 0 -12 -12 -12 H 0',
    'M 180 90 H 110 q -12 0 -12 12 V 140 q 0 12 -12 12 H 0',
    'M 300 90 H 360 q 12 0 12 -12 V 52 q 0 -12 12 -12 H 480',
    'M 300 90 H 372 q 12 0 12 12 V 128 q 0 12 12 12 H 480',
  ]
  return (
    <svg className="intro-trazas" viewBox="0 0 480 180" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <g fill="none" strokeLinecap="round">
        {d.map((x, i) => <path key={'b' + i} className="intro-traza" style={{ animationDelay: `${0.55 + i * 0.08}s` }} pathLength="1" d={x} stroke="#9cc9e8" strokeWidth="1.5" />)}
        {d.map((x, i) => <path key={'p' + i} className="intro-pulso" style={{ animationDelay: `${1 + i * 0.15}s` }} pathLength="1000" d={x} stroke="#009cde" strokeWidth="2.5" />)}
      </g>
      {[[0, 28], [0, 152], [480, 40], [480, 140]].map(([x, y], i) => <circle key={i} className="intro-nodo" style={{ animationDelay: `${1.3 + i * 0.12}s` }} cx={x === 0 ? 6 : 474} cy={y} r="4" fill="#009cde" />)}
    </svg>
  )
}

export function PantallaMarca({ nombre = 'Sieler', subtitulo = 'Servicios Integrales', texto, cargando, saliendo, onClick }) {
  return (
    <div className={`intro ${saliendo ? 'saliendo' : ''} ${cargando ? 'cargando' : ''}`} onClick={onClick} role="status" aria-label={texto || `Abriendo ${nombre}`}>
      <div className="intro-centro">
        <div className="intro-escena"><Trazas /><SimboloAnimado /></div>
        <div className="intro-nombre">{nombre.toUpperCase().split('').map((c, i) => <span key={i} style={{ animationDelay: `${0.75 + i * 0.06}s` }}>{c}</span>)}</div>
        {subtitulo && <div className="intro-sub">{subtitulo.toUpperCase()}</div>}
        <div className="intro-barra"><span /></div>
        {texto && <div className="intro-texto">{texto}</div>}
      </div>
    </div>
  )
}

export default function Intro({ children }) {
  const [fase, setFase] = useState(() => {
    try { return sessionStorage.getItem('sieler.intro') ? 'fin' : 'mostrar' } catch { return 'fin' }
  })
  useEffect(() => {
    if (fase !== 'mostrar') return
    try { sessionStorage.setItem('sieler.intro', '1') } catch {}
    const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches
    const t1 = setTimeout(() => setFase('saliendo'), reducido ? 500 : 2300)
    return () => clearTimeout(t1)
  }, [fase])
  useEffect(() => {
    if (fase !== 'saliendo') return
    const t = setTimeout(() => setFase('fin'), 450)
    return () => clearTimeout(t)
  }, [fase])
  return (
    <>
      {children}
      {fase !== 'fin' && <PantallaMarca saliendo={fase === 'saliendo'} onClick={() => setFase('saliendo')} />}
    </>
  )
}
