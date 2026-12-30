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
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { SourceIpTable } from '@/features/keys/components/source-ip-table'
import { requireServerSuccess } from '@/lib/server-error-message'

import { getAdminUserSourceIps, getAdminUserTokens } from '../api'

export function UserTokenSourceIps(props: { userId: number }) {
  const { t } = useTranslation()
  const [tokenId, setTokenId] = useState(0)
  const [page, setPage] = useState(1)
  const tokensQuery = useQuery({
    queryKey: ['admin-user-tokens', props.userId],
    queryFn: async () =>
      requireServerSuccess(await getAdminUserTokens(props.userId)),
  })
  const ipsQuery = useQuery({
    queryKey: ['admin-user-source-ips', props.userId, tokenId, page],
    queryFn: async () =>
      requireServerSuccess(
        await getAdminUserSourceIps(props.userId, {
          tokenId: tokenId || undefined,
          p: page,
          pageSize: 20,
        })
      ),
  })

  const tokenData = tokensQuery.data?.data
  const tokens = Array.isArray(tokenData) ? tokenData : []
  const ipItems = ipsQuery.data?.data?.items
  const rows = Array.isArray(ipItems) ? ipItems : []
  const total = ipsQuery.data?.data?.total ?? 0
  const pageCount = Math.max(1, Math.ceil(total / 20))

  return (
    <div className='flex flex-col gap-3'>
      <div className='flex flex-wrap items-center gap-2'>
        <label className='text-muted-foreground text-xs' htmlFor='admin-key-filter'>
          {t('API Keys')}
        </label>
        <select
          id='admin-key-filter'
          className='border-input bg-background h-8 rounded-md border px-2 text-sm'
          value={tokenId}
          onChange={(event) => {
            setTokenId(Number(event.target.value))
            setPage(1)
          }}
        >
          <option value={0}>{t('All')}</option>
          {tokens.map((token) => (
            <option key={token.id} value={token.id}>
              {token.name}
            </option>
          ))}
        </select>
      </div>
      {ipsQuery.isLoading ? (
        <p className='text-muted-foreground text-xs'>{t('Loading...')}</p>
      ) : null}
      {ipsQuery.isError ? (
        <div className='flex items-center gap-2'>
          <p className='text-muted-foreground text-xs'>
            {t('Failed to load source IPs')}
          </p>
          <Button
            type='button'
            variant='outline'
            size='sm'
            onClick={() => void ipsQuery.refetch()}
          >
            {t('Retry')}
          </Button>
        </div>
      ) : null}
      {!ipsQuery.isLoading && !ipsQuery.isError ? (
        <SourceIpTable rows={rows} showKeyName={tokenId === 0} />
      ) : null}
      {pageCount > 1 ? (
        <div className='flex items-center gap-2'>
          <Button
            type='button'
            variant='outline'
            size='sm'
            disabled={page <= 1}
            onClick={() => setPage((current) => current - 1)}
          >
            {t('Previous')}
          </Button>
          <Button
            type='button'
            variant='outline'
            size='sm'
            disabled={page >= pageCount}
            onClick={() => setPage((current) => current + 1)}
          >
            {t('Next')}
          </Button>
        </div>
      ) : null}
    </div>
  )
}
