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
import { useTranslation } from 'react-i18next'

import { DEFAULT_LOGO, isDefaultBrandLogo } from '@/lib/constants'
import { cn } from '@/lib/utils'

import { NoctoIcon } from './nocto-icon'
import { noctoLockupName, type NoctoIconName } from './nocto-icon-names'

export interface SystemLogoProps {
  logo?: string
  alt: string
  variant?: 'mark' | 'lockup' | 'stacked'
  name?: NoctoIconName
  className?: string
  imgClassName?: string
  size?: number
}

export function SystemLogo(props: SystemLogoProps) {
  const { i18n } = useTranslation()
  const logo = props.logo || DEFAULT_LOGO
  const variant = props.variant ?? 'mark'
  const size = props.size ?? 24

  if (!isDefaultBrandLogo(logo)) {
    return (
      <img
        src={logo}
        alt={props.alt}
        className={cn('object-contain', props.imgClassName, props.className)}
      />
    )
  }

  let iconName: NoctoIconName = 'mark'
  if (props.name) {
    iconName = props.name
  } else if (variant === 'lockup') {
    iconName = noctoLockupName(i18n.language, 'horizontal')
  } else if (variant === 'stacked') {
    iconName = noctoLockupName(i18n.language, 'stacked')
  }

  return (
    <NoctoIcon
      name={iconName}
      title={props.alt}
      size={size}
      className={props.className}
    />
  )
}
