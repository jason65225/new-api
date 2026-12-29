import { api } from '@/lib/http-client'

export type StatementMonth = {
  month: string
  status: string
  statement_no?: string
  dispute_deadline?: number
}

export type StatementItem = {
  capability_id: string
  name: string
  calls: number
  success: number
  failed: number
  pending: number
  billed_quantity: number
  unit: string
  consume_usd: string
  refund_usd: string
  net_usd: string
  unit_price?: number
}

export type StatementView = {
  month: string
  timezone: string
  currency: string
  status: string
  statement_no: string
  as_of: string
  period_start: string
  period_end: string
  dispute_deadline?: string
  dispute_open?: boolean
  dispute_expired?: boolean
  ticket_no?: string
  quota_per_unit: number
  summary: {
    opening_usd: string
    topup_usd: string
    consume_usd: string
    refund_usd: string
    adjustment_usd: string
    closing_usd: string
  }
  items: StatementItem[]
  daily: { date: string; consume_usd: string }[]
  topup_count: number
  disputes?: {
    ticket_no: string
    status: string
    created_at: number
    resolved_at?: number
    resolution_note?: string
  }[]
}

export async function getStatementMonths() {
  const res = await api.get('/api/billing/statements/')
  return res.data as { success: boolean; data: StatementMonth[]; message?: string }
}

export async function getStatement(month: string, lang: string) {
  const res = await api.get(`/api/billing/statements/${month}`, { params: { lang } })
  return res.data as { success: boolean; data: StatementView; message?: string }
}

export async function downloadStatementFile(month: string, kind: 'csv' | 'pdf', lang: string) {
  const res = await api.get(`/api/billing/statements/${month}/export.${kind}`, {
    params: { lang },
    responseType: 'blob',
  })
  return res.data as Blob
}

export async function submitStatementDispute(month: string, form: FormData) {
  const res = await api.post(`/api/billing/statements/${month}/disputes`, form)
  return res.data as { success: boolean; data?: { ticket_no: string }; message?: string }
}

export async function updateStatementEmailEnabled(enabled: boolean) {
  const res = await api.put('/api/user/self', { statement_email_enabled: enabled })
  return res.data as { success: boolean; message?: string }
}

export async function adminListDisputes(params: Record<string, string | number | undefined>) {
  const res = await api.get('/api/admin/billing/disputes', { params })
  return res.data as {
    success: boolean
    data: { items: AdminDispute[]; total: number }
    message?: string
  }
}

export type AdminDispute = {
  id: number
  ticket_no: string
  user_id: number
  username?: string
  month: string
  type: string
  status: string
  created_at: number
  description: string
  contact: string
}

export async function adminGetDispute(id: number) {
  const res = await api.get(`/api/admin/billing/disputes/${id}`)
  return res.data as { success: boolean; data: Record<string, unknown>; message?: string }
}

export async function adminResolveDispute(id: number, note: string, adjustmentUSD: string) {
  const res = await api.post(`/api/admin/billing/disputes/${id}/resolve`, {
    note,
    adjustment_usd: adjustmentUSD,
  })
  return res.data as {
    success: boolean
    data?: { dispute?: Record<string, unknown>; resolver?: string }
    message?: string
  }
}

export async function getWalletAdjustments(start: number, end: number) {
  const res = await api.get('/api/billing/statements/adjustments', { params: { start, end } })
  return res.data as {
    success: boolean
    data?: { id: number; created_at: number; amount: number; kind: string }[]
    message?: string
  }
}

export async function adminDisputeAttachmentBlob(id: number) {
  const res = await api.get(`/api/admin/billing/statements/attachments/${id}`, { responseType: 'blob' })
  return res.data as Blob
}
