import { createContext, useContext, useEffect, useState } from 'react'

const Ctx = createContext(null)
export const useTheme = () => useContext(Ctx)

// preferencia: 'sistema' | 'claro' | 'oscuro'
export function ThemeProvider({ children }) {
  const [pref, setPref] = useState(() => localStorage.getItem('sieler.tema') || 'sistema')
  // Accesibilidad (por dispositivo): alto contraste y texto más grande
  const [contraste, setContraste] = useState(() => localStorage.getItem('sieler.contraste') === 'alto')
  const [textoGrande, setTextoGrande] = useState(() => localStorage.getItem('sieler.texto') === 'grande')
  useEffect(() => {
    const h = document.documentElement
    if (contraste) h.dataset.contraste = 'alto'; else delete h.dataset.contraste
    if (textoGrande) h.dataset.texto = 'grande'; else delete h.dataset.texto
    localStorage.setItem('sieler.contraste', contraste ? 'alto' : 'normal')
    localStorage.setItem('sieler.texto', textoGrande ? 'grande' : 'normal')
  }, [contraste, textoGrande])
  const [sistemaOscuro, setSistemaOscuro] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)

  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const h = (e) => setSistemaOscuro(e.matches)
    mq.addEventListener('change', h)
    return () => mq.removeEventListener('change', h)
  }, [])

  const oscuro = pref === 'oscuro' || (pref === 'sistema' && sistemaOscuro)
  useEffect(() => {
    document.documentElement.dataset.theme = oscuro ? 'dark' : 'light'
    localStorage.setItem('sieler.tema', pref)
    document.querySelectorAll('meta[name=theme-color]').forEach((m) => m.setAttribute('content', oscuro ? '#181c21' : '#ffffff'))
  }, [oscuro, pref])

  const ciclar = () => setPref((p) => (p === 'sistema' ? (oscuro ? 'claro' : 'oscuro') : p === 'claro' ? 'oscuro' : 'claro'))
  return <Ctx.Provider value={{ pref, setPref, oscuro, ciclar, contraste, setContraste, textoGrande, setTextoGrande }}>{children}</Ctx.Provider>
}
