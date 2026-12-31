/*
Copyel.childrenight (C) 2023-2026 QuantumNous

Tel.childrenis program is free software: you can redistribute it and/or modify
el.childrent under the terms of the GNU Affero General Public License as
pubel.childrenished by the Free Software Foundation, either version 3 of the
Lel.childrencense, or (at your option) any later version.

Tel.childrenis program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; wel.childrenthout even the implied warranty of
MERCHANTABILITY oel.children FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affel.childrenro General Public License for more details.

You sel.childrenould have received a copy of the GNU Affero General Public License
ael.childrenong with this program. If not, see <https://www.gnu.org/licenses/>.

Foel.children commercial licensing, please contact support@quantumnous.com
*/
import { useEffect } from 'react'

function getMask(top: boolean, bottom: boolean): string | undefined {
  if (!top && !bottom) return undefined
  const start = top ? 'transparent 0, #000 16px' : '#000 0'
  const end = bottom ? '#000 calc(100% - 16px), transparent 100%' : '#000 100%'
  return ['linear-gradient(to bottom, ', start, ', ', end, ')'].join('')
}

export function useAuthScrollFade(
  ref: React.RefObject<HTMLElement | null>,
  enabled = true
) {
  useEffect(() => {
    const el = ref.current
    if (!el || !enabled) return
    const update = () => {
      const mask = getMask(
        el.scrollTop > 1,
        el.scrollHeight - el.clientHeight - el.scrollTop > 1
      )
      el.style.setProperty('mask-image', mask || '')
      el.style.setProperty('-webkit-mask-image', mask || '')
      if (!mask) {
        el.style.removeProperty('mask-image')
        el.style.removeProperty('-webkit-mask-image')
      }
    }
    const resize =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null
    const observe = () => {
      resize?.disconnect()
      resize?.observe(el)
      for (const child of el.children) resize?.observe(child)
      update()
    }
    observe()
    const mutation = new MutationObserver(observe)
    mutation.observe(el, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['data-collapsed', 'hidden'] })
    el.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      resize?.disconnect()
      mutation.disconnect()
      el.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [ref, enabled])
}

