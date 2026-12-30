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
import { render } from '@testing-library/react'
import { expect, test } from 'vitest'

import { SectionPageLayout } from '../section-page-layout'

test('hides the title area when there is no title text and no actions', () => {
  const { container } = render(
    <SectionPageLayout>
      <SectionPageLayout.Content>
        <p>Settings body</p>
      </SectionPageLayout.Content>
    </SectionPageLayout>
  )

  const header = container.querySelector('.hidden')
  expect(header).not.toBeNull()
  expect(header?.textContent).toBe('')
})

test('keeps the title area when an action is present', () => {
  const { getByRole } = render(
    <SectionPageLayout>
      <SectionPageLayout.Actions>
        <button type='button'>Save Changes</button>
      </SectionPageLayout.Actions>
      <SectionPageLayout.Content>
        <p>Settings body</p>
      </SectionPageLayout.Content>
    </SectionPageLayout>
  )

  expect(getByRole('button', { name: 'Save Changes' })).toBeVisible()
})
