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
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'

import { SourceIpTable } from '@/features/keys/components/source-ip-table'
import { requireServerSuccess } from '@/lib/server-error-message'

import { getAdminUserTokens } from '../api'

export function UserTokenSourceIps(props: { userId: number }) {
  const { t } = useTranslation()
  const query = useQuery({
    queryKey: ['admin-user-tokens', props.userId],
    queryFn: async () => requireServerSuccess(await getAdminUserTokens(props.userId)),
  })

  if (query.isLoading) {
    return <p className='text-muted-foreground text-xs'>{t('Loading...')}</p>
  }
  const tokens = query.data?.data ?? []
  if (tokens.length === 0) {
    return <p className='text-muted-foreground text-xs'>{t('No API keys yet')}</p>
  }

  return (
    <div className='flex flex-col gap-4'>
      {tokens.map((token) => (
        <div key={token.id} className='rounded-md border border-white/10 p-3'>
          <div className='mb-2 text-sm font-medium'>{token.name}</div>
          <div className='text-muted-foreground mb-2 text-xs'>
            {t('Recent source IPs')}
          </div>
          <SourceIpTable rows={token.source_ips ?? []} />
        </div>
      ))}
    </div>
  )
}
