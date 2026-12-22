// Motor de fórmulas para campos calculados (estilo Power BI / Looker Studio).
// Sintaxis: [Campo] + [Otro] * 2,  SI([Estado] = "Finalizado", 1, 0),  DIAS([Inicio], HOY())
// No usa eval: tokeniza, arma un árbol y lo evalúa con funciones de una lista blanca.

const num = (v) => (v === null || v === undefined || v === '' ? 0 : typeof v === 'number' ? v : Number(v) || 0)
const fecha = (v) => (v ? new Date(String(v).length === 10 ? v + 'T00:00:00' : v) : null)
const iso = (d) => (d && !isNaN(d) ? new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10) : null)

export const FUNCIONES = {
  SI: { args: '(condición, si_verdadero, si_falso)', desc: 'Devuelve un valor u otro según la condición.', fn: (c, a, b) => (c ? a : b) },
  Y: { args: '(cond1, cond2, …)', desc: 'Verdadero si todas son verdaderas.', fn: (...a) => a.every(Boolean) },
  O: { args: '(cond1, cond2, …)', desc: 'Verdadero si alguna es verdadera.', fn: (...a) => a.some(Boolean) },
  NO: { args: '(condición)', desc: 'Invierte la condición.', fn: (a) => !a },
  VACIO: { args: '(valor)', desc: 'Verdadero si el valor está vacío.', fn: (a) => a === null || a === undefined || a === '' },
  SIVACIO: { args: '(valor, alternativo)', desc: 'Si el valor está vacío, usa el alternativo.', fn: (a, b) => (a === null || a === undefined || a === '' ? b : a) },
  REDONDEAR: { args: '(número, decimales)', desc: 'Redondea.', fn: (a, d = 0) => { const p = 10 ** num(d); return Math.round(num(a) * p) / p } },
  ABS: { args: '(número)', desc: 'Valor absoluto.', fn: (a) => Math.abs(num(a)) },
  MAX: { args: '(a, b, …)', desc: 'Mayor de los valores.', fn: (...a) => Math.max(...a.map(num)) },
  MIN: { args: '(a, b, …)', desc: 'Menor de los valores.', fn: (...a) => Math.min(...a.map(num)) },
  DIVIDIR: { args: '(a, b)', desc: 'a / b, devuelve 0 si b es 0.', fn: (a, b) => (num(b) ? num(a) / num(b) : 0) },
  HOY: { args: '()', desc: 'Fecha de hoy.', fn: () => iso(new Date()) },
  DIAS: { args: '(desde, hasta)', desc: 'Días entre dos fechas.', fn: (a, b) => { const x = fecha(a), y = fecha(b); return x && y ? Math.round((y - x) / 86400000) : null } },
  HORAS: { args: '(desde, hasta)', desc: 'Horas entre dos fechas/horas.', fn: (a, b) => { const x = fecha(a), y = fecha(b); return x && y ? Math.round(((y - x) / 3600000) * 100) / 100 : null } },
  AÑO: { args: '(fecha)', desc: 'Año de una fecha.', fn: (a) => fecha(a)?.getFullYear() ?? null },
  MES: { args: '(fecha)', desc: 'Mes (1-12).', fn: (a) => (fecha(a) ? fecha(a).getMonth() + 1 : null) },
  DIA: { args: '(fecha)', desc: 'Día del mes.', fn: (a) => fecha(a)?.getDate() ?? null },
  AÑOMES: { args: '(fecha)', desc: 'Texto "2026-12" para agrupar por mes.', fn: (a) => (a ? String(a).slice(0, 7) : null) },
  CONCAT: { args: '(texto1, texto2, …)', desc: 'Une textos.', fn: (...a) => a.map((x) => x ?? '').join('') },
  MAYUS: { args: '(texto)', desc: 'Texto en mayúsculas.', fn: (a) => String(a ?? '').toUpperCase() },
  MINUS: { args: '(texto)', desc: 'Texto en minúsculas.', fn: (a) => String(a ?? '').toLowerCase() },
  IZQUIERDA: { args: '(texto, n)', desc: 'Primeros n caracteres.', fn: (a, n) => String(a ?? '').slice(0, num(n)) },
  CONTIENE: { args: '(texto, buscado)', desc: 'Verdadero si contiene el texto.', fn: (a, b) => String(a ?? '').toLowerCase().includes(String(b ?? '').toLowerCase()) },
  TEXTO: { args: '(valor)', desc: 'Convierte a texto.', fn: (a) => (a === null || a === undefined ? '' : String(a)) },
  NUMERO: { args: '(valor)', desc: 'Convierte a número.', fn: (a) => num(a) },
}

function tokenizar(src) {
  const t = []
  let i = 0
  while (i < src.length) {
    const c = src[i]
    if (/\s/.test(c)) { i++; continue }
    if (c === '[') { const j = src.indexOf(']', i); if (j < 0) throw new Error('Falta cerrar «]»'); t.push({ k: 'campo', v: src.slice(i + 1, j).trim() }); i = j + 1; continue }
    if (c === '"' || c === "'") { const j = src.indexOf(c, i + 1); if (j < 0) throw new Error('Falta cerrar las comillas'); t.push({ k: 'texto', v: src.slice(i + 1, j) }); i = j + 1; continue }
    if (/[0-9.]/.test(c)) { let j = i; while (j < src.length && /[0-9.]/.test(src[j])) j++; t.push({ k: 'num', v: Number(src.slice(i, j)) }); i = j; continue }
    if (/[A-Za-zÁÉÍÓÚÑáéíóúñ_]/.test(c)) { let j = i; while (j < src.length && /[A-Za-zÁÉÍÓÚÑáéíóúñ_0-9]/.test(src[j])) j++; t.push({ k: 'id', v: src.slice(i, j).toUpperCase() }); i = j; continue }
    const two = src.slice(i, i + 2)
    if (['<=', '>=', '<>', '!=', '==', '&&', '||'].includes(two)) { t.push({ k: 'op', v: two }); i += 2; continue }
    if ('+-*/%(),=<>&'.includes(c)) { t.push({ k: 'op', v: c }); i++; continue }
    throw new Error(`Carácter no válido: «${c}»`)
  }
  return t
}

// Gramática: or → and → comp → suma → prod → unario → átomo
export function compilar(src) {
  const tk = tokenizar(String(src || ''))
  let p = 0
  const ver = (v) => tk[p] && tk[p].k === 'op' && tk[p].v === v
  const tomar = (v) => { if (!ver(v)) throw new Error(`Se esperaba «${v}»`); p++ }
  const or = () => { let a = and(); while (ver('||') || (tk[p]?.k === 'id' && tk[p].v === 'O' && tk[p + 1]?.v !== '(')) { p++; a = { o: 'or', a, b: and() } } return a }
  const and = () => { let a = comp(); while (ver('&&') || (tk[p]?.k === 'id' && tk[p].v === 'Y' && tk[p + 1]?.v !== '(')) { p++; a = { o: 'and', a, b: comp() } } return a }
  const comp = () => { let a = suma(); for (const op of ['<=', '>=', '<>', '!=', '==', '=', '<', '>']) if (ver(op)) { p++; return { o: op, a, b: suma() } } return a }
  const suma = () => { let a = prod(); while (ver('+') || ver('-') || ver('&')) { const o = tk[p++].v; a = { o, a, b: prod() } } return a }
  const prod = () => { let a = un(); while (ver('*') || ver('/') || ver('%')) { const o = tk[p++].v; a = { o, a, b: un() } } return a }
  const un = () => { if (ver('-')) { p++; return { o: 'neg', a: un() } } return at() }
  const at = () => {
    const t = tk[p]
    if (!t) throw new Error('La fórmula termina antes de tiempo')
    if (t.k === 'num' || t.k === 'texto') { p++; return { o: 'lit', v: t.v } }
    if (t.k === 'campo') { p++; return { o: 'campo', v: t.v } }
    if (t.k === 'id') {
      p++
      if (t.v === 'VERDADERO') return { o: 'lit', v: true }
      if (t.v === 'FALSO') return { o: 'lit', v: false }
      if (!FUNCIONES[t.v]) throw new Error(`Función desconocida: ${t.v}`)
      tomar('(')
      const args = []
      if (!ver(')')) { args.push(or()); while (ver(',')) { p++; args.push(or()) } }
      tomar(')')
      return { o: 'fn', f: t.v, args }
    }
    if (ver('(')) { p++; const e = or(); tomar(')'); return e }
    throw new Error(`No se esperaba «${t.v}»`)
  }
  const ast = or()
  if (p < tk.length) throw new Error(`Sobra «${tk[p].v}» al final`)
  const campos = []
  const rec = (n) => { if (!n) return; if (n.o === 'campo') campos.push(n.v); rec(n.a); rec(n.b); (n.args || []).forEach(rec) }
  rec(ast)
  return { ast, campos }
}

const igual = (a, b) => (typeof a === 'number' || typeof b === 'number' ? num(a) === num(b) : String(a ?? '').toLowerCase() === String(b ?? '').toLowerCase())

export function evaluar(n, fila) {
  switch (n.o) {
    case 'lit': return n.v
    case 'campo': return fila[n.v]
    case 'neg': return -num(evaluar(n.a, fila))
    case 'fn': return FUNCIONES[n.f].fn(...n.args.map((x) => evaluar(x, fila)))
    case 'or': return !!(evaluar(n.a, fila) || evaluar(n.b, fila))
    case 'and': return !!(evaluar(n.a, fila) && evaluar(n.b, fila))
  }
  const a = evaluar(n.a, fila), b = evaluar(n.b, fila)
  switch (n.o) {
    case '+': return typeof a === 'string' && isNaN(Number(a)) ? `${a}${b ?? ''}` : num(a) + num(b)
    case '&': return `${a ?? ''}${b ?? ''}`
    case '-': return num(a) - num(b)
    case '*': return num(a) * num(b)
    case '/': return num(b) ? num(a) / num(b) : null
    case '%': return num(b) ? num(a) % num(b) : null
    case '=': case '==': return igual(a, b)
    case '<>': case '!=': return !igual(a, b)
    case '<': return a < b
    case '>': return a > b
    case '<=': return a <= b
    case '>=': return a >= b
  }
  return null
}
