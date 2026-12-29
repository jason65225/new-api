import { describe, expect, it } from 'vitest'

import { longestMatchingNavPath } from '../nocto-nav'

const PATHS = [
  '/dashboard',
  '/keys',
  '/wallet',
  '/usage-logs',
  '/statements',
  '/profile',
  '/security',
  '/dashboard/models',
  '/usage-logs/common',
  '/usage-logs/task',
  '/usage-logs/audit',
  '/statement-disputes',
  '/system-settings/nocto',
]

describe('longestMatchingNavPath', () => {
  it.each([
    ['/usage-logs', '/usage-logs'],
    ['/usage-logs/common', '/usage-logs/common'],
    ['/usage-logs/task', '/usage-logs/task'],
    ['/usage-logs/audit', '/usage-logs/audit'],
    ['/dashboard', '/dashboard'],
    ['/dashboard/models', '/dashboard/models'],
    ['/statements', '/statements'],
    ['/statement-disputes/12', '/statement-disputes'],
    ['/system-settings/nocto', '/system-settings/nocto'],
    ['/system-settings/billing/payment', '/system-settings/nocto'],
    ['/security', '/security'],
  ])('highlights only %s as %s', (pathname, expected) => {
    expect(longestMatchingNavPath(pathname, PATHS)).toBe(expected)
  })
})
