import { useEffect, useRef } from 'react'

export function useOverlay(open: boolean, tag: string, close: () => void) {
  const fn = useRef(close)
  fn.current = close
  useEffect(() => {
    if (!open) return
    if (history.state?.o !== tag) history.pushState({ o: tag }, '', `#${tag}`)
    const pop = () => { if (history.state?.o !== tag) fn.current() }
    addEventListener('popstate', pop)
    return () => {
      removeEventListener('popstate', pop)
      if (history.state?.o === tag) history.back()
    }
  }, [open, tag])
}
