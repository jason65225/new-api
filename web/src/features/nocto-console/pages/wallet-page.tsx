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
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { getApiKeys } from '@/features/keys/api'
import { getWalletAdjustments } from '@/features/nocto-console/api/statements'
import { getUserLogs } from '@/features/usage-logs/api'
import { LOG_TYPE_ENUM } from '@/features/usage-logs/constants'
import type { UsageLog } from '@/features/usage-logs/data/schema'
import {
  cancelTopup,
  getTopupCashier,
  getTopupStatus,
  getUserBillingHistory,
  isApiSuccess,
  requestPayment,
  requestStripePayment,
} from '@/features/wallet/api'
import { useRedemption, useTopupInfo } from '@/features/wallet/hooks'
import {
  getDefaultPaymentType,
  isStripePayment,
  submitPaymentForm,
} from '@/features/wallet/lib'
import { PayMethodChipIcon } from '@/features/nocto-console/components/pay-method-chip-icon'
import type {
  PaymentMethod,
  TopupRecord,
  UserWalletData,
} from '@/features/wallet/types'
import { useStatus } from '@/hooks/use-status'
import { getSelf } from '@/lib/api'
import { getCurrencyDisplay } from '@/lib/currency'
import { formatQuota } from '@/lib/format'

function statusRecord(status: unknown): Record<string, unknown> | null {
  if (!status || typeof status !== 'object') return null
  const root = status as { data?: unknown }
  if (root.data && typeof root.data === 'object') {
    return root.data as Record<string, unknown>
  }
  return status as Record<string, unknown>
}

function statusFlag(status: unknown, key: string): boolean {
  return statusRecord(status)?.[key] === true
}

function statusText(status: unknown, key: string, fallback: string): string {
  const value = statusRecord(status)?.[key]
  return typeof value === 'string' && value.trim() ? value.trim() : fallback
}

function parseUsdCents(raw: string): number | null {
  const text = raw.trim()
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return null
  const [whole, frac = ''] = text.split('.')
  const cents = Number(whole) * 100 + Number((frac + '00').slice(0, 2))
  return Number.isSafeInteger(cents) ? cents : null
}

function formatUsdCents(cents: number): string {
  const sign = cents < 0 ? '-' : ''
  const abs = Math.abs(cents)
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`
}

function parsePresets(raw: string): number[] {
  const values = raw
    .split(',')
    .map((item) => parseUsdCents(item))
    .filter((item): item is number => item != null && item > 0)
    .map((cents) => cents / 100)
  return values.length ? values : [10, 50, 100, 500]
}

function paymentFailureToast(
  response: {
    data?: unknown
    message_key?: string
    message_params?: Record<string, unknown>
  },
  t: (key: string, options?: Record<string, unknown>) => string
): string {
  if (response.message_key) {
    return t(response.message_key, response.message_params)
  }
  if (typeof response.data === 'string' && response.data.trim()) {
    return response.data
  }
  return t('Payment request failed')
}

function formatLedgerUsd(usd: number, positive: boolean): string {
  const abs = Math.abs(usd)
  const trimmed = abs.toFixed(4).replace(/0+$/, '').replace(/\.$/, '')
  const frac = trimmed.split('.')[1] || ''
  const digits = Math.max(2, frac.length)
  return `${positive ? '+' : '-'}$${abs.toFixed(digits)}`
}

function formatNeutralUsd(usd: number): string {
  const abs = Math.abs(usd)
  const trimmed = abs.toFixed(4).replace(/0+$/, '').replace(/\.$/, '')
  const frac = trimmed.split('.')[1] || ''
  const digits = Math.max(2, frac.length)
  return `$${abs.toFixed(digits)}`
}

function topupUsdAmount(item: TopupRecord): number {
  return item.credit_quota != null ? quotaToUsd(item.credit_quota) : item.amount
}

function topupStatusLabel(
  status: string,
  t: (key: string) => string
): string | null {
  if (status === 'pending') return t('Awaiting payment')
  if (status === 'expired') return t('Timed out')
  if (status === 'cancelled') return t('Cancelled')
  if (status === 'failed') return t('Failed')
  return null
}

function canResumePendingTopup(item: TopupRecord): boolean {
  return (
    item.status === 'pending' &&
    (item.payment_provider === 'epay' || !item.payment_provider)
  )
}

function quotaToUsd(quota: number): number {
  const { config } = getCurrencyDisplay()
  const unit = config.quotaPerUnit > 0 ? config.quotaPerUnit : 500000
  return quota / unit
}

type LedgerRow = {
  id: string
  time: number
  date: string
  type: 'topup' | 'redeem' | 'usage' | 'refund'
  label: string
  detail: string
  amount: string
  positive: boolean
  tone: 'in' | 'out' | 'neutral'
  tradeNo?: string
  resumable?: boolean
}

function ledgerAmountColor(tone: LedgerRow['tone']): string {
  if (tone === 'in') return '#34D399'
  if (tone === 'neutral') return '#9CA3AF'
  return '#CBD5E1'
}

function toDateInput(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function formatUtcTime(timestamp: number): string {
  return `${new Date(timestamp * 1000).toISOString().slice(0, 19).replace('T', ' ')} UTC`
}

function formatUsdAmount(value: number, positive: boolean): string {
  return formatLedgerUsd(value, positive)
}

function parseUsdFromContent(content: string): number | null {
  const match = content.match(/[\$＄]\s*([0-9]+(?:\.[0-9]+)?)/)
  if (!match) return null
  const value = Number(match[1])
  return Number.isFinite(value) ? value : null
}

function parseQuotaDelta(
  content: string
): { quota: number; increase: boolean } | null {
  const increase = content.match(
    /(?:Increased user quota by|增加用户额度|增加使用者額度|增加用户配额)\s*([0-9]+)/i
  )
  if (increase) return { quota: Number(increase[1]), increase: true }
  const decrease = content.match(
    /(?:Decreased user quota by|减少用户额度|減少使用者額度|减少用户配额)\s*([0-9]+)/i
  )
  if (decrease) return { quota: Number(decrease[1]), increase: false }
  return null
}

function isRedemptionLog(content: string): boolean {
  return /redemption code|兑换码|兌換碼|code ID/i.test(content)
}

function redemptionCodeId(content: string): string {
  const match =
    content.match(/code ID[:\s#]*([0-9A-Za-z-]+)/i) ||
    content.match(/#([0-9A-Za-z-]+)/)
  return match?.[1] || ''
}

function isPlaceholderPayMethod(method: PaymentMethod): boolean {
  const name = `${method.name} ${method.type}`.toLowerCase()
  return /自定义|自定義|custom\s*\d*/i.test(name)
}

const PAY_METHOD_FALLBACK: Record<string, string> = {
  wxpay: 'WeChat Pay',
  alipay: 'Alipay',
  paynow: 'PayNow',
  crypto: 'Cryptocurrency',
  usdt_direct: 'USDT',
}

function payMethodLabel(
  method: PaymentMethod | string,
  methods: PaymentMethod[],
  t: (key: string) => string
): string {
  const type = typeof method === 'string' ? method : method.type
  const configured =
    typeof method === 'string'
      ? methods.find((item) => item.type === method)?.name
      : method.name
  let brand: string | null = null
  if (type === 'wxpay') brand = 'WeChat Pay'
  else if (type === 'alipay') brand = 'Alipay'
  if (brand) {
    const name = configured?.trim()
    if (
      !name ||
      ['微信支付', '微信', '支付宝', '支付寶', 'Alipay', 'WeChat Pay'].includes(
        name
      )
    ) {
      return brand
    }
    return name
  }
  if (configured?.trim()) return configured.trim()
  const fallback = PAY_METHOD_FALLBACK[type]
  if (fallback) return t(fallback)
  if (type === 'stripe') return 'Stripe'
  return t('Online payment')
}

function formatOrderAmount(amount: number, currency: string): string {
  const value = Number.isFinite(amount) ? amount.toFixed(2) : '0.00'
  if (currency === 'USD') return `$${value}`
  if (currency === 'CNY') return `¥${value}`
  return `${value} ${currency}`
}

type CashierSession = {
  url: string
  params: Record<string, unknown>
  windowName: string
}

type WaitingOrder = {
  tradeNo: string
  amount: number
  currency: string
  status: string
}

export function NoctoWalletPage() {
  const { t } = useTranslation()
  const search = useSearch({ from: '/_authenticated/wallet/' })
  const navigate = useNavigate()
  const { status } = useStatus()
  const presets = parsePresets(
    statusText(status, 'nocto_wallet_topup_presets', '10,50,100,500')
  )
  const minTopupCents =
    parseUsdCents(statusText(status, 'nocto_wallet_min_topup', '0.10')) || 10
  const minTopup = minTopupCents / 100
  const { topupInfo } = useTopupInfo()
  const { redeemCode, redeeming } = useRedemption()
  const [user, setUser] = useState<UserWalletData | null>(null)
  const [keyCount, setKeyCount] = useState<number | null>(null)
  const [amount, setAmount] = useState(presets[0] || minTopup)
  const [custom, setCustom] = useState((presets[0] || minTopup).toFixed(2))
  const [method, setMethod] = useState<PaymentMethod | null>(null)
  const [redeem, setRedeem] = useState('')
  const [topups, setTopups] = useState<TopupRecord[]>([])
  const [logs, setLogs] = useState<UsageLog[]>([])
  const [adjustments, setAdjustments] = useState<
    { id: number; created_at: number; amount: number; kind: string }[]
  >([])
  const [ledgerType, setLedgerType] = useState<'all' | LedgerRow['type']>('all')
  const [start, setStart] = useState(() => {
    const date = new Date()
    date.setDate(date.getDate() - 7)
    return toDateInput(date)
  })
  const [end, setEnd] = useState(() => toDateInput(new Date()))
  const [preset, setPreset] = useState<'7' | '30' | 'month'>('7')
  const [waiting, setWaiting] = useState<WaitingOrder | null>(null)
  const [cashier, setCashier] = useState<CashierSession | null>(null)
  const [cashierBlocked, setCashierBlocked] = useState(false)
  const [pendingNote, setPendingNote] = useState(false)
  const [paying, setPaying] = useState(false)
  const [pollStopped, setPollStopped] = useState(false)
  const [cashierUnavailable, setCashierUnavailable] = useState(false)
  const [cancelTradeNo, setCancelTradeNo] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const [continuingTradeNo, setContinuingTradeNo] = useState<string | null>(
    null
  )
  const pollStartedAt = useRef(0)

  async function refresh() {
    const self = await getSelf()
    if (self?.success && self.data) setUser(self.data as UserWalletData)
    const history = await getUserBillingHistory(1, 100)
    if (history.success && history.data) setTopups(history.data.items || [])
    const usage = await getUserLogs({ p: 1, page_size: 100 })
    if (usage.success && usage.data)
      setLogs((usage.data.items || []) as UsageLog[])
    const keys = await getApiKeys({ p: 1, size: 1 })
    if (keys.success && keys.data) setKeyCount(keys.data.total || 0)
  }

  useEffect(() => {
    void refresh()
  }, [])

  useEffect(() => {
    if (search.focus !== 'topup') return
    const input = document.getElementById('wallet-topup-amount')
    input?.scrollIntoView({ block: 'center' })
    input?.focus()
  }, [search.focus])

  useEffect(() => {
    const tradeNo = search.topup?.trim()
    if (!tradeNo) return
    pollStartedAt.current = Date.now()
    setPollStopped(false)
    void getTopupStatus(tradeNo)
      .then((response) => {
        if (!response.success || !response.data) return
        setWaiting({
          tradeNo: response.data.trade_no,
          amount: response.data.amount,
          currency: response.data.currency,
          status: response.data.status,
        })
        if (response.data.status === 'success') {
          void refresh()
          window.dispatchEvent(new Event('nocto-balance-changed'))
        }
      })
      .catch(() => undefined)
  }, [search.topup])

  useEffect(() => {
    if (!waiting || waiting.status !== 'pending' || pollStopped) return
    const tradeNo = waiting.tradeNo
    const timer = window.setInterval(() => {
      if (Date.now() - pollStartedAt.current > 15 * 60 * 1000) {
        window.clearInterval(timer)
        setPollStopped(true)
        return
      }
      void applyOrderStatus(tradeNo)
    }, 3000)
    return () => window.clearInterval(timer)
  }, [pollStopped, waiting?.status, waiting?.tradeNo])

  useEffect(() => {
    const from = Math.floor(new Date(`${start}T00:00:00Z`).getTime() / 1000)
    const to = Math.floor(new Date(`${end}T23:59:59Z`).getTime() / 1000) + 1
    let cancelled = false
    void getWalletAdjustments(from, to).then((ledger) => {
      if (cancelled) return
      if (ledger.success && ledger.data) setAdjustments(ledger.data)
    })
    return () => {
      cancelled = true
    }
  }, [end, start])

  const onlineTopupEnabled = Boolean(
    statusFlag(status, 'online_topup_enabled') ||
    topupInfo?.online_topup_enabled ||
    topupInfo?.enable_online_topup ||
    topupInfo?.enable_stripe_topup ||
    topupInfo?.enable_creem_topup ||
    topupInfo?.enable_waffo_topup ||
    topupInfo?.enable_waffo_pancake_topup
  )
  const methods = onlineTopupEnabled
    ? (topupInfo?.pay_methods ?? []).filter(
        (item) => !isPlaceholderPayMethod(item)
      )
    : []

  useEffect(() => {
    if (!method && methods[0]) {
      setMethod(methods[0])
    }
  }, [method, methods])

  const rows = useMemo(() => {
    const ledger: LedgerRow[] = []
    for (const item of topups) {
      const time = item.complete_time || item.create_time
      const redeemLike = (item.payment_method || '')
        .toLowerCase()
        .includes('redeem')
      const credited = item.status === 'success' || redeemLike
      const statusLabel = redeemLike ? null : topupStatusLabel(item.status, t)
      const usd = topupUsdAmount(item)
      ledger.push({
        id: `topup-${item.id}`,
        time,
        date: new Date(time * 1000).toISOString().slice(0, 10),
        type: redeemLike ? 'redeem' : 'topup',
        label: redeemLike ? t('Redemption code') : t('Online top-up'),
        detail: redeemLike
          ? t('Redemption code top-up')
          : `${payMethodLabel(item.payment_method, topupInfo?.pay_methods ?? [], t)} · ${item.trade_no}${
              statusLabel ? ` · ${statusLabel}` : ''
            }`,
        amount: credited ? formatLedgerUsd(usd, true) : formatNeutralUsd(usd),
        positive: credited,
        tone: credited ? 'in' : 'neutral',
        tradeNo: item.trade_no,
        resumable: !redeemLike && canResumePendingTopup(item),
      })
    }
    for (const log of logs) {
      if (
        log.type !== LOG_TYPE_ENUM.CONSUME &&
        log.type !== LOG_TYPE_ENUM.REFUND &&
        log.type !== LOG_TYPE_ENUM.MANAGE &&
        log.type !== LOG_TYPE_ENUM.TOPUP
      ) {
        continue
      }
      const quotaDelta = parseQuotaDelta(log.content)
      const isManualAdjust =
        log.type === LOG_TYPE_ENUM.MANAGE || quotaDelta !== null
      const redeem =
        log.type === LOG_TYPE_ENUM.TOPUP &&
        isRedemptionLog(log.content) &&
        !isManualAdjust
      if (log.type === LOG_TYPE_ENUM.TOPUP && !redeem && !isManualAdjust) {
        continue
      }
      const refund = log.type === LOG_TYPE_ENUM.REFUND
      let amount = formatLedgerUsd(
        quotaToUsd(Math.abs(log.quota)),
        Boolean(refund || isManualAdjust || redeem)
      )
      let positive = refund || isManualAdjust || redeem
      if (!log.quota || log.quota === 0) {
        const usd = parseUsdFromContent(log.content)
        if (usd != null) {
          positive = !/decreas|减少|減少/i.test(log.content)
          amount = formatUsdAmount(usd, positive)
        } else if (quotaDelta) {
          positive = quotaDelta.increase
          amount = formatLedgerUsd(
            quotaToUsd(quotaDelta.quota),
            quotaDelta.increase
          )
        }
      } else if (isManualAdjust) {
        positive = quotaDelta
          ? quotaDelta.increase
          : log.quota > 0 || /increas|增加/i.test(log.content)
        amount = formatLedgerUsd(quotaToUsd(Math.abs(log.quota)), positive)
      }
      let type: LedgerRow['type'] = 'usage'
      let label = t('Usage charge')
      let detail = log.model_name || t('Capability')
      if (redeem) {
        type = 'redeem'
        label = t('Redemption code')
        const codeId = redemptionCodeId(log.content)
        detail = `${t('Redemption code top-up')}${codeId ? ` #${codeId}` : ''}`
      } else if (isManualAdjust) {
        type = 'refund'
        label = t('Adjustment / refund')
        detail = t('Admin manual adjustment')
      } else if (refund) {
        type = 'refund'
        label = t('Refund')
        detail = `${t('Refund')}${log.model_name ? ` · ${log.model_name}` : ''}`
      } else if (log.prompt_tokens + log.completion_tokens > 0) {
        detail = `${log.model_name || t('Capability')} · ${log.prompt_tokens} / ${log.completion_tokens}`
      }
      ledger.push({
        id: `log-${log.id}`,
        time: log.created_at,
        date: new Date(log.created_at * 1000).toISOString().slice(0, 10),
        type,
        label,
        detail,
        amount,
        positive,
        tone: positive ? 'in' : 'out',
      })
    }
    for (const item of adjustments) {
      const positive = item.amount > 0
      ledger.push({
        id: `adjust-${item.id}`,
        time: item.created_at,
        date: new Date(item.created_at * 1000).toISOString().slice(0, 10),
        type: 'refund',
        label: t('Adjustment'),
        detail:
          item.kind === 'dispute_adjustment'
            ? t('Statement dispute adjustment')
            : t('Balance adjustment'),
        amount: formatLedgerUsd(quotaToUsd(Math.abs(item.amount)), positive),
        positive,
        tone: positive ? 'in' : 'out',
      })
    }
    return ledger
      .filter((row) => (ledgerType === 'all' ? true : row.type === ledgerType))
      .filter(
        (row) => (!start || row.date >= start) && (!end || row.date <= end)
      )
      .sort((a, b) => b.time - a.time)
  }, [
    adjustments,
    end,
    ledgerType,
    logs,
    start,
    t,
    topupInfo?.pay_methods,
    topups,
  ])

  function applyPreset(next: '7' | '30' | 'month') {
    const now = new Date()
    const from = new Date()
    if (next === '7') from.setDate(now.getDate() - 7)
    if (next === '30') from.setDate(now.getDate() - 30)
    if (next === 'month') from.setDate(1)
    setPreset(next)
    setStart(toDateInput(from))
    setEnd(toDateInput(now))
  }

  function openCashier(session: CashierSession, popup: Window | null) {
    if (popup && !popup.closed) {
      submitPaymentForm(session.url, session.params, session.windowName)
      setCashierBlocked(false)
      return
    }
    setCashierBlocked(true)
  }

  const customCents = parseUsdCents(custom)
  const customHasTooManyDecimals = /^\d+\.\d{3,}$/.test(custom.trim())
  let amountError = ''
  if (custom.trim() === '' || (customCents == null && !customHasTooManyDecimals)) {
    amountError = t('Invalid top-up amount format')
  } else if (customHasTooManyDecimals) {
    amountError = t('Top-up amount can have at most 2 decimal places')
  } else if (customCents != null && customCents < minTopupCents) {
    amountError = t('Minimum top-up ${{amount}}', {
      amount: formatUsdCents(minTopupCents),
    })
  } else if (!method?.type) {
    amountError = t('Select a payment method')
  } else if (
    customCents != null &&
    customCents % 100 !== 0 &&
    isStripePayment(method.type)
  ) {
    amountError = t('This payment method only accepts whole amounts')
  }
  const payDisabled = methods.length === 0 || paying || Boolean(amountError)

  async function pay() {
    if (paying) return
    if (amountError) {
      toast.error(amountError)
      return
    }
    const paymentType = method?.type || getDefaultPaymentType(topupInfo, amount)
    if (!onlineTopupEnabled || methods.length === 0 || !paymentType) {
      toast.error(t('Select a payment method'))
      return
    }
    const windowName = `nocto_cashier_${Date.now()}`
    const popup = window.open('about:blank', windowName)
    setPaying(true)
    try {
      if (isStripePayment(paymentType)) {
        const response = await requestStripePayment({
          amount: Math.floor(amount),
          payment_method: 'stripe',
        })
        const payLink =
          response.data && typeof response.data.pay_link === 'string'
            ? response.data.pay_link
            : ''
        if (!isApiSuccess(response) || !payLink) {
          popup?.close()
          toast.error(paymentFailureToast(response, t))
          return
        }
        if (popup && !popup.closed) popup.location.href = payLink
        else window.open(payLink, '_blank')
        return
      }
      const response = await requestPayment({
        amount: custom.trim(),
        payment_method: paymentType,
      })
      if (!isApiSuccess(response) || !response.data) {
        popup?.close()
        toast.error(paymentFailureToast(response, t))
        return
      }
      const url = response.url
      const params = response.data
      const tradeNo =
        typeof params.out_trade_no === 'string' ? params.out_trade_no : ''
      if (!url || !tradeNo) {
        popup?.close()
        toast.error(paymentFailureToast(response, t))
        return
      }
      const session = { url, params, windowName }
      setCashier(session)
      setCashierUnavailable(false)
      openCashier(session, popup)
      const money = Number(params.money)
      const currency = params.money_type === 'USD' ? 'USD' : 'CNY'
      pollStartedAt.current = Date.now()
      setPollStopped(false)
      setWaiting({
        tradeNo,
        amount: Number.isFinite(money) ? money : amount,
        currency,
        status: 'pending',
      })
      setPendingNote(false)
    } catch {
      popup?.close()
      toast.error(t('Payment request failed'))
    } finally {
      setPaying(false)
    }
  }

  function closeWaiting() {
    if (waiting?.status === 'pending') setPendingNote(true)
    setWaiting(null)
    setCashierBlocked(false)
    setCashierUnavailable(false)
    setPollStopped(false)
    if (search.topup) {
      void navigate({
        to: '/wallet',
        search: search.show_history ? { show_history: true } : {},
        replace: true,
      })
    }
  }

  async function applyOrderStatus(tradeNo: string) {
    try {
      const response = await getTopupStatus(tradeNo)
      if (!response.success || !response.data) return
      const next = response.data
      setWaiting((current) =>
        current && current.tradeNo === tradeNo
          ? {
              tradeNo,
              amount: next.amount,
              currency: next.currency,
              status: next.status,
            }
          : current
      )
      if (next.status === 'success') {
        await refresh()
        window.dispatchEvent(new Event('nocto-balance-changed'))
        setPendingNote(false)
        setPollStopped(false)
        return
      }
      if (next.status === 'expired' || next.status === 'cancelled') {
        await refresh()
        setCashierUnavailable(true)
      }
    } catch {
      // Retry on the next poll tick.
    }
  }

  async function reopenCashier() {
    if (!waiting) return
    const windowName = cashier?.windowName || `nocto_cashier_${Date.now()}`
    const popup = window.open('about:blank', windowName)
    try {
      if (cashier) {
        openCashier(cashier, popup)
        return
      }
      const response = await getTopupCashier(waiting.tradeNo)
      if (!isApiSuccess(response) || !response.data || !response.url) {
        popup?.close()
        setCashierUnavailable(true)
        return
      }
      const session = {
        url: response.url,
        params: response.data,
        windowName,
      }
      setCashier(session)
      setCashierUnavailable(false)
      openCashier(session, popup)
    } catch {
      popup?.close()
      setCashierUnavailable(true)
    }
  }

  function waitingStatusText(status: string): string {
    if (status === 'success') return t('Top-up successful')
    if (status === 'failed') return t('Payment failed')
    if (status === 'expired') return t('Timed out')
    if (status === 'cancelled') return t('Cancelled')
    if (status === 'pending') return t('Awaiting payment')
    return t('Waiting for payment')
  }

  async function continuePayment(tradeNo: string) {
    if (continuingTradeNo) return
    const windowName = `nocto_cashier_${Date.now()}`
    const popup = window.open('about:blank', windowName)
    setContinuingTradeNo(tradeNo)
    try {
      const statusResponse = await getTopupStatus(tradeNo)
      if (!statusResponse.success || !statusResponse.data) {
        popup?.close()
        toast.error(paymentFailureToast(statusResponse, t))
        return
      }
      pollStartedAt.current = Date.now()
      setPollStopped(false)
      setCashier(null)
      setCashierBlocked(false)
      setWaiting({
        tradeNo: statusResponse.data.trade_no,
        amount: statusResponse.data.amount,
        currency: statusResponse.data.currency,
        status: statusResponse.data.status,
      })
      if (statusResponse.data.status !== 'pending') {
        popup?.close()
        setCashierUnavailable(true)
        await refresh()
        return
      }
      const response = await getTopupCashier(tradeNo)
      if (!isApiSuccess(response) || !response.data || !response.url) {
        popup?.close()
        setCashierUnavailable(true)
        toast.error(paymentFailureToast(response, t))
        return
      }
      const session = {
        url: response.url,
        params: response.data,
        windowName,
      }
      setCashier(session)
      setCashierUnavailable(false)
      openCashier(session, popup)
      setPendingNote(false)
    } catch {
      popup?.close()
      toast.error(t('Payment request failed'))
    } finally {
      setContinuingTradeNo(null)
    }
  }

  async function confirmCancelPending() {
    if (!cancelTradeNo || cancelling) return
    setCancelling(true)
    try {
      const response = await cancelTopup(cancelTradeNo)
      if (!isApiSuccess(response)) {
        toast.error(
          response.message === 'not found'
            ? t('Payment request failed')
            : t(response.message || 'This order is no longer pending payment')
        )
        await refresh()
        return
      }
      setCancelTradeNo(null)
      if (waiting?.tradeNo === cancelTradeNo) {
        setWaiting(null)
        setCashier(null)
        setCashierBlocked(false)
        setCashierUnavailable(false)
      }
      await refresh()
    } catch {
      toast.error(t('Payment request failed'))
    } finally {
      setCancelling(false)
    }
  }

  async function redeemNow() {
    const ok = await redeemCode(redeem)
    if (ok) {
      setRedeem('')
      await refresh()
    }
  }

  if (!user) {
    return (
      <div className='card' aria-busy='true'>
        <div className='skeleton-line' />
        <div className='skeleton-line' />
        <div className='skeleton-line' />
      </div>
    )
  }

  return (
    <>
      <div className='page-head'>
        <div>
          <h1 className='page-title'>{t('Wallet & Recharge')}</h1>
          <p className='page-sub'>
            {t(
              'Top up online, redeem codes, and track every balance change in one ledger.'
            )}
          </p>
        </div>
      </div>
      <div className='wallet-grid'>
        <div className='card'>
          <div className='card-head'>
            <div>
              <div className='card-title'>{t('Online top-up')}</div>
              <div className='card-sub'>
                {t(' credited instantly · billed in USD by actual usage')}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className='card-sub'>{t('Current balance')}</div>
              <div
                className='mono'
                style={{ fontSize: 22, fontWeight: 700, color: '#fff' }}
              >
                {user ? formatQuota(user.quota) : '—'}
              </div>
            </div>
          </div>
          {onlineTopupEnabled ? (
            <>
              <div className='amount-grid'>
                {presets.map((value) => (
                  <button
                    key={value}
                    className={`amt-btn${amount === value ? ' active' : ''}`}
                    type='button'
                    onClick={() => {
                      setAmount(value)
                      setCustom(value.toFixed(2))
                    }}
                  >
                    ${value.toFixed(2)}
                  </button>
                ))}
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  marginBottom: 10,
                  flexWrap: 'wrap',
                }}
              >
                <span
                  className='muted'
                  style={{ fontSize: 12.5, whiteSpace: 'nowrap' }}
                >
                  {t('Custom amount (USD)')}
                </span>
                <input
                  id='wallet-topup-amount'
                  className='input mono'
                  style={{ width: 150 }}
                  inputMode='decimal'
                  value={custom}
                  onChange={(event) => {
                    const next = event.target.value
                    if (next !== '' && !/^\d*\.?\d{0,2}$/.test(next)) return
                    setCustom(next)
                    const cents = parseUsdCents(next)
                    if (cents != null) setAmount(cents / 100)
                  }}
                />
                <span className='muted' style={{ fontSize: 12 }}>
                  {t('Minimum ${{amount}}, at most 2 decimal places', {
                    amount: formatUsdCents(minTopupCents),
                  })}
                </span>
              </div>
              <div className='pay-methods'>
                {methods.length === 0 ? (
                  <span className='muted'>
                    {t(
                      'Online top-up is not enabled. Use a redemption code first.'
                    )}
                  </span>
                ) : (
                  methods
                    .filter(
                      (item, index, list) =>
                        list.findIndex((entry) => entry.type === item.type) ===
                        index
                    )
                    .map((item) => (
                    <button
                      key={item.type}
                      className={`pay-chip${method?.type === item.type ? ' active' : ''}`}
                      type='button'
                      onClick={() => setMethod(item)}
                    >
                      {item.icon?.trim() ? (
                        <span className='pay-chip-icon' aria-hidden='true'>
                          <PayMethodChipIcon
                            type={item.type}
                            icon={item.icon}
                            name={item.name}
                          />
                        </span>
                      ) : null}
                      {payMethodLabel(item, methods, t)}
                    </button>
                  ))
                )}
              </div>
              {amountError ? (
                <p className='muted' style={{ fontSize: 12, marginBottom: 8 }}>
                  {amountError}
                </p>
              ) : null}
              <button
                className='btn btn-primary'
                style={{ width: '100%', padding: 11 }}
                type='button'
                disabled={payDisabled}
                onClick={() => void pay()}
              >
                {t('Top up now')} ${formatUsdCents(customCents ?? Math.round(amount * 100))} →
              </button>
            </>
          ) : (
            <div
              style={{
                marginTop: 8,
                padding: '14px 16px',
                borderRadius: 12,
                background: 'rgba(255,107,26,0.08)',
                border: '1px solid rgba(255,107,26,0.22)',
              }}
            >
              <p
                style={{ margin: '0 0 10px', color: '#FFD0B5', fontSize: 13.5 }}
              >
                {t(
                  'Online top-up is temporarily unavailable. Redeem a code or contact us for an enterprise top-up.'
                )}
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <a className='btn btn-sm' href='#redeem-code'>
                  {t('Redeem a code')}
                </a>
                <Link to='/contact' className='btn btn-sm'>
                  {t('Enterprise top-up')}
                </Link>
              </div>
            </div>
          )}
        </div>
        <div
          id='redeem-code'
          className='card'
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <div className='card-title'>{t('Redeem a code')}</div>
            <p className='card-sub' style={{ margin: '4px 0 16px' }}>
              {t(
                'Enter a promotional or business redemption code. Credit is written to the balance immediately.'
              )}
            </p>
            <div className='field'>
              <label>{t('Redemption code')}</label>
              <input
                className='input mono'
                value={redeem}
                onChange={(event) => setRedeem(event.target.value)}
                placeholder={t('Enter the 32-character redemption code')}
              />
            </div>
            <button
              className='btn btn-primary'
              style={{ width: '100%' }}
              type='button'
              disabled={redeeming || !redeem.trim()}
              onClick={() => void redeemNow()}
            >
              {t('Redeem now')}
            </button>
          </div>
          {keyCount === 0 ? (
            <div
              style={{
                marginTop: 18,
                padding: '12px 14px',
                borderRadius: 10,
                background: 'rgba(255,107,26,0.08)',
                border: '1px solid rgba(255,107,26,0.22)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <span style={{ fontSize: 12.5, color: '#FFD0B5' }}>
                {t('After topping up, remember to create an API key')}
              </span>
              <Link to='/keys' className='btn btn-sm'>
                {t('Go to keys')} →
              </Link>
            </div>
          ) : null}
        </div>
      </div>
      <div className='card'>
        <div className='card-head' style={{ flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div className='card-title'>{t('Balance history')}</div>
            <div className='card-sub'>
              {t(
                'Online top-ups, redemption codes, admin adjustments, usage charges, and refunds'
              )}
            </div>
            {pendingNote ? (
              <div className='hint'>
                {t('Pending orders update automatically.')}
              </div>
            ) : null}
          </div>
          <div className='filter-pills'>
            {(
              [
                ['all', t('All')],
                ['topup', t('Online top-up')],
                ['redeem', t('Redemption code')],
                ['usage', t('Usage charge')],
                ['refund', t('Adjustment / refund')],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                className={`fpill${ledgerType === value ? ' active' : ''}`}
                type='button'
                onClick={() => setLedgerType(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div
          className='toolbar'
          style={{ marginBottom: 14, justifyContent: 'flex-end' }}
        >
          <div className='date-range-wrap'>
            <span style={{ fontSize: 12, color: 'var(--text-3)' }}>
              {t('Date range')}
            </span>
            <input
              type='date'
              lang='en-CA'
              className='date-input'
              value={start}
              onChange={(event) => setStart(event.target.value)}
            />
            <span className='date-sep'>→</span>
            <input
              type='date'
              lang='en-CA'
              className='date-input'
              value={end}
              onChange={(event) => setEnd(event.target.value)}
            />
          </div>
          <button
            className={`date-preset${preset === '7' ? ' active' : ''}`}
            type='button'
            onClick={() => applyPreset('7')}
          >
            {t('Last 7 days')}
          </button>
          <button
            className={`date-preset${preset === '30' ? ' active' : ''}`}
            type='button'
            onClick={() => applyPreset('30')}
          >
            {t('Last 30 days')}
          </button>
          <button
            className={`date-preset${preset === 'month' ? ' active' : ''}`}
            type='button'
            onClick={() => applyPreset('month')}
          >
            {t('This month')}
          </button>
        </div>
        <div className='table-wrap'>
          <table>
            <thead>
              <tr>
                <th>{t('Time (UTC)')}</th>
                <th>{t('Change type')}</th>
                <th>{t('Description / reference')}</th>
                <th style={{ textAlign: 'right' }}>{t('Amount')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className='empty'>
                    {t('No balance changes in this range')}
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td className='mono muted'>{formatUtcTime(row.time)}</td>
                    <td>
                      <span className='badge b-slate'>{row.label}</span>
                    </td>
                    <td>
                      <div>{row.detail}</div>
                      {row.resumable && row.tradeNo ? (
                        <div className='ledger-actions'>
                          <button
                            className='btn btn-sm btn-primary'
                            type='button'
                            disabled={continuingTradeNo === row.tradeNo}
                            onClick={() => {
                              if (row.tradeNo) void continuePayment(row.tradeNo)
                            }}
                          >
                            {t('Continue payment')}
                          </button>
                          <button
                            className='btn btn-sm'
                            type='button'
                            onClick={() => {
                              if (row.tradeNo) setCancelTradeNo(row.tradeNo)
                            }}
                          >
                            {t('Cancel')}
                          </button>
                        </div>
                      ) : null}
                    </td>
                    <td
                      className='mono'
                      style={{
                        textAlign: 'right',
                        color: ledgerAmountColor(row.tone),
                        fontWeight: row.tone === 'in' ? 600 : 400,
                      }}
                    >
                      {row.amount}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      {waiting ? (
        <div className='modal-backdrop open' role='presentation'>
          <div
            className='modal kd'
            role='dialog'
            aria-modal='true'
            aria-labelledby='topup-wait-title'
          >
            <div className='kd-head'>
              <h2 id='topup-wait-title'>{waitingStatusText(waiting.status)}</h2>
              <button
                className='kd-close'
                type='button'
                aria-label={t('Close')}
                onClick={closeWaiting}
              >
                ×
              </button>
            </div>
            <div className='kd-body'>
              <dl className='success-summary'>
                <div>
                  <dt>{t('Order number')}</dt>
                  <dd className='mono'>{waiting.tradeNo}</dd>
                </div>
                <div>
                  <dt>{t('Amount')}</dt>
                  <dd className='mono'>
                    {formatOrderAmount(waiting.amount, waiting.currency)}
                  </dd>
                </div>
                <div>
                  <dt>{t('Status')}</dt>
                  <dd>{waitingStatusText(waiting.status)}</dd>
                </div>
                {waiting.status === 'success' && user ? (
                  <div>
                    <dt>{t('Current balance')}</dt>
                    <dd className='mono'>{formatQuota(user.quota)}</dd>
                  </div>
                ) : null}
              </dl>
              {pollStopped && waiting.status === 'pending' ? (
                <div className='hint' style={{ marginTop: 12 }}>
                  {t('Automatic status checks stopped')}
                  <button
                    className='btn btn-sm'
                    style={{ marginLeft: 8 }}
                    type='button'
                    onClick={() => {
                      pollStartedAt.current = Date.now()
                      setPollStopped(false)
                      void applyOrderStatus(waiting.tradeNo)
                    }}
                  >
                    {t('Query again')}
                  </button>
                </div>
              ) : null}
              {cashierUnavailable ? (
                <div className='hint' style={{ marginTop: 12 }}>
                  {t('The cashier cannot be reopened for this order.')}
                </div>
              ) : null}
              {cashierBlocked && cashier ? (
                <button
                  className='btn btn-primary'
                  style={{ width: '100%', marginTop: 14 }}
                  type='button'
                  onClick={() => {
                    const popup = window.open('about:blank', cashier.windowName)
                    openCashier(cashier, popup)
                  }}
                >
                  {t('Open cashier')}
                </button>
              ) : null}
            </div>
            <div className='kd-foot'>
              {waiting.status === 'pending' ? (
                <>
                  {cashierUnavailable ? null : (
                    <button
                      className='btn'
                      type='button'
                      onClick={() => void reopenCashier()}
                    >
                      {t('Reopen cashier')}
                    </button>
                  )}
                  <button className='btn' type='button' onClick={closeWaiting}>
                    {t('Cancel and use another method')}
                  </button>
                </>
              ) : (
                <button
                  className='btn btn-primary'
                  type='button'
                  onClick={closeWaiting}
                >
                  {t('Close')}
                </button>
              )}
            </div>
          </div>
        </div>
      ) : null}
      {cancelTradeNo ? (
        <div className='modal-backdrop open' role='presentation'>
          <div
            className='modal kd'
            role='dialog'
            aria-modal='true'
            aria-labelledby='topup-cancel-title'
          >
            <div className='kd-head'>
              <h2 id='topup-cancel-title'>{t('Cancel this pending top-up?')}</h2>
              <button
                className='kd-close'
                type='button'
                aria-label={t('Close')}
                onClick={() => setCancelTradeNo(null)}
              >
                ×
              </button>
            </div>
            <div className='kd-body'>
              <p className='delete-desc'>
                {t(
                  'The order will be marked as cancelled. If payment is received later, the balance will still be credited.'
                )}
              </p>
            </div>
            <div className='kd-foot'>
              <button
                className='btn'
                type='button'
                disabled={cancelling}
                onClick={() => setCancelTradeNo(null)}
              >
                {t('Keep order')}
              </button>
              <button
                className='btn btn-danger'
                type='button'
                disabled={cancelling}
                onClick={() => void confirmCancelPending()}
              >
                {t('Cancel')}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}
