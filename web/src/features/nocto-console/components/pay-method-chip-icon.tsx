/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import { CreditCard } from 'lucide-react'
import { useEffect, useState } from 'react'

import { getPaymentIcon, normalizeHttpIconUrl } from '@/features/wallet/lib/ui'

export function PayMethodChipIcon(props: {
  type: string
  icon?: string
  name: string
}) {
  const iconValue = props.icon?.trim() ?? ''
  const safeUrl = normalizeHttpIconUrl(iconValue)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
    if (!safeUrl) return
    const image = new Image()
    image.referrerPolicy = 'no-referrer'
    image.onerror = () => setFailed(true)
    image.src = safeUrl
    return () => {
      image.onerror = null
    }
  }, [safeUrl])

  if (!iconValue) return null
  if (safeUrl && !failed) {
    return (
      <span
        className='pay-chip-mask'
        style={{
          maskImage: `url("${safeUrl}")`,
          WebkitMaskImage: `url("${safeUrl}")`,
        }}
      />
    )
  }
  if (safeUrl && failed) {
    return <CreditCard className='pay-chip-glyph' aria-hidden='true' />
  }
  const named = getPaymentIcon(props.type, 'pay-chip-glyph', iconValue, props.name)
  if (!named) {
    return <CreditCard className='pay-chip-glyph' aria-hidden='true' />
  }
  return <>{named}</>
}
