import { useEffect, useState } from 'react'
import Logo from './Logo'

// Proteção "melhor esforço": a proteção real é a marca d'água gravada nas imagens
// e o arquivo original só ser liberado após a compra.
export default function ArtGuard() {
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    let t: number | undefined
    const hide = () => { setHidden(true); document.body.classList.add('art-hidden') }
    const show = () => { setHidden(false); document.body.classList.remove('art-hidden') }
    const flash = () => { hide(); window.clearTimeout(t); t = window.setTimeout(() => { if (document.hasFocus()) show() }, 1500) }

    const onKey = (e: KeyboardEvent) => {
      const k = e.key
      if (k === 'PrintScreen' || (e.metaKey && e.shiftKey && ['3', '4', '5', 's', 'S'].includes(k)) || (e.ctrlKey && e.shiftKey && (k === 's' || k === 'S'))) flash()
      if ((e.ctrlKey || e.metaKey) && (k === 's' || k === 'p')) e.preventDefault()
    }
    const onCtx = (e: MouseEvent) => { if ((e.target as HTMLElement)?.closest('.art')) e.preventDefault() }
    const onDrag = (e: DragEvent) => { if ((e.target as HTMLElement)?.closest('.art')) e.preventDefault() }
    const onVis = () => (document.hidden ? hide() : show())

    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onKey)
    window.addEventListener('blur', hide)
    window.addEventListener('focus', show)
    document.addEventListener('visibilitychange', onVis)
    document.addEventListener('contextmenu', onCtx)
    document.addEventListener('dragstart', onDrag)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onKey)
      window.removeEventListener('blur', hide)
      window.removeEventListener('focus', show)
      document.removeEventListener('visibilitychange', onVis)
      document.removeEventListener('contextmenu', onCtx)
      document.removeEventListener('dragstart', onDrag)
    }
  }, [])

  return hidden ? <div className="guard" aria-hidden="true"><span><Logo />milenapina.com.br</span></div> : null
}
