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
import { SystemLogo } from '@/components/nocto-icon'
import { isDefaultBrandLogo } from '@/lib/constants'
import { cn } from '@/lib/utils'

interface HeaderLogoProps {
  src: string
  alt?: string
  loading: boolean
  logoLoaded: boolean
  className?: string
  variant?: 'mark' | 'lockup' | 'stacked'
  size?: number
}

/**
 * Logo component for header with loading state
 * Shows image only when fully loaded for smooth UX
 */
export function HeaderLogo({
  src,
  alt = 'logo',
  loading,
  logoLoaded,
  className,
  variant = 'mark',
  size = 24,
}: HeaderLogoProps) {
  const ready = isDefaultBrandLogo(src) || (!loading && logoLoaded)
  return (
    <SystemLogo
      logo={src}
      alt={alt}
      variant={variant}
      size={size}
      className={cn(
        'transition-opacity duration-200',
        ready ? 'opacity-100' : 'opacity-0',
        className
      )}
      imgClassName={cn('h-6 w-6 rounded-lg object-contain', className)}
    />
  )
}
