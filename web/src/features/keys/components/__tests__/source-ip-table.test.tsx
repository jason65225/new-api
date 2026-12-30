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
import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'

import { SourceIpTable } from '../source-ip-table'

test('shows the masked key name when listing every key', () => {
  render(
    <SourceIpTable
      showKeyName
      rows={[
        {
          ip: '203.0.113.10',
          country: 'US',
          asn: 64500,
          as_org: 'Example',
          count: 2,
          last_seen: 1_800_000_000,
          token_id: 7,
          token_name: 'p***r',
        },
      ]}
    />
  )

  expect(screen.getByRole('columnheader', { name: 'Name' })).toBeVisible()
  expect(screen.getByText('p***r')).toBeVisible()
})
