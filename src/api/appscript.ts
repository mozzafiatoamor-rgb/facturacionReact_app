// ============================================================
// APPSCRIPT.TS — SOLO ESCRITURAS vía Apps Script Web App POST
// Único canal de mutación. NetworkOnly en Workbox.
// ============================================================

import type { AppConfig, BatchItem, Cliente, EmailData } from './types'

function getConfig(): AppConfig {
  try {
    return JSON.parse(localStorage.getItem('_mzf_facturas_config') ?? 'null') ?? { sheetId: '', apiKey: '', scriptUrl: '' }
  } catch {
    return { sheetId: '', apiKey: '', scriptUrl: '' }
  }
}

function getScriptUrl(): string {
  const { scriptUrl } = getConfig()
  if (!scriptUrl) throw new Error('Apps Script URL no configurada')
  return scriptUrl
}

async function post<T>(body: object): Promise<T> {
  const url = getScriptUrl()
  const res = await fetch(url, {
    method: 'POST',
    body: JSON.stringify(body),
  })
  const data = await res.json() as { success: boolean; error?: string } & T
  if (!data.success) throw new Error(data.error ?? 'Error en Apps Script')
  return data
}

// ── APPEND genérico ────────────────────────────────────────
export async function appendRow(sheet: string, values: string[]): Promise<void> {
  await post({ action: 'append', sheet, values })
}

// ── BATCH APPEND (optimiza cold-start: 1 llamada HTTP) ─────
export async function batchAppend(
  items: BatchItem[],
  emailData?: EmailData,
): Promise<void> {
  const body: Record<string, unknown> = { action: 'batchAppend', items }
  if (emailData) body.emailData = emailData
  await post(body)
}

// ── UPDATE STATUS ──────────────────────────────────────────
export async function updateStatus(
  solId: string,
  status: string,
  notas = '',
): Promise<void> {
  await post({ action: 'updateStatus', solId, status, notas })
}

// ── UPDATE CLIENTE ─────────────────────────────────────────
export async function updateCliente(
  rfc: string,
  data: Partial<Cliente>,
): Promise<void> {
  await post({ action: 'updateCliente', rfc, data })
}

// ── SEND CONFIRMATION (email) ──────────────────────────────
export async function sendConfirmation(
  solId: string,
  emailData?: EmailData,
): Promise<void> {
  await post({ action: 'sendConfirmation', solId, emailData })
}

// ── DELETE ROW ─────────────────────────────────────────────
export async function deleteRow(sheet: string, row: number): Promise<void> {
  await post({ action: 'delete', sheet, row })
}

// ── CLEANUP FAILED (elimina solicitud + cliente fallido) ──
export async function cleanupFailed(
  solId: string,
  rfc: string,
  isNewCliente: boolean,
): Promise<void> {
  await post({ action: 'cleanupFailed', solId, rfc, isNewCliente })
}

// ── TIMBRAR FACTURA (Facturapi) ───────────────────────────
export interface TimbradoInput {
  rfc: string
  razonSocial: string
  regimen: string
  usoCfdi: string
  email: string
  codigoPostal: string
  telefono?: string
  monto: string
  tipoPago: string
  negocio: string
  folioPrefix?: string
  mesa?: string
  mesero?: string
  comentarios?: string
  recibo?: string         // número de recibo (solo Mozzafiato)
  fechaSolicitud?: string // fecha en que se generó el link
}

export interface TimbradoResult {
  success: boolean
  invoiceId: string
  uuid: string
  folioNumber: string
  pdfBase64: string
  xmlBase64: string
  error?: string
}

export async function timbrarFactura(input: TimbradoInput): Promise<TimbradoResult> {
  return post<TimbradoResult>({ action: 'timbrarFactura', ...input })
}

// ── LIST INVOICES (Facturapi) ─────────────────────────────
export interface FacturapiInvoice {
  id: string
  uuid: string
  date: string
  status: string
  cancellationStatus: string
  folioNumber: string | number
  series: string
  customerName: string
  customerRfc: string
  total: number
  subtotal: number
  iva: number
  isr: number
  ish: number
  paymentForm: string | number
}

export async function listInvoices(dateFrom: string, dateTo: string): Promise<FacturapiInvoice[]> {
  const res = await post<{ invoices: FacturapiInvoice[] }>({ action: 'listInvoices', dateFrom, dateTo })
  return res.invoices
}

// ── CANCELAR FACTURA (Facturapi) ─────────────────────────
export interface CancelResult {
  success: boolean
  status: string
  uuid: string
  acusePdfBase64: string
  error?: string
}

export async function cancelInvoice(
  invoiceId: string,
  motive = '02',
  substitution = '',
): Promise<CancelResult> {
  return post<CancelResult>({ action: 'cancelInvoice', invoiceId, motive, substitution })
}

// ── DESCARGAR ACUSE DE CANCELACIÓN ───────────────────────
export interface AcuseResult {
  success: boolean
  acusePdfBase64: string
  acuseXmlBase64: string
}

export async function downloadAcuse(invoiceId: string): Promise<AcuseResult> {
  return post<AcuseResult>({ action: 'downloadAcuse', invoiceId })
}

// ── DESCARGAR FACTURA (PDF + XML) ────────────────────────
export interface InvoiceFilesResult {
  success: boolean
  pdfBase64: string
  xmlBase64: string
}

export async function downloadInvoice(invoiceId: string): Promise<InvoiceFilesResult> {
  return post<InvoiceFilesResult>({ action: 'downloadInvoice', invoiceId })
}

// ── VALIDAR RECIBO LOYVERSE ──────────────────────────────
export interface ReciboValidation {
  found: boolean
  total: number
  receiptNumber: string
  error: string | null
}

export async function validateRecibo(receiptNumber: string): Promise<ReciboValidation> {
  return post<ReciboValidation>({ action: 'validateRecibo', receiptNumber })
}

// ── GUARDAR PROMOS ───────────────────────────────────────
export async function savePromos(promos: { negocio: string; headline: string; tagline: string; cta: string; link: string }[]): Promise<void> {
  await post({ action: 'savePromos', promos })
}

// ── LINKS CORTOS ──────────────────────────────────────────
export interface LinkPayload {
  m: string   // mesa
  $: string   // monto
  t: string   // tipoPago
  w: string   // mesero
  f: string   // fecha
  h: string   // hora
  n: string   // negocio
  e: number   // exp timestamp
  r?: string  // recibo (solo Mozzafiato)
  p?: string  // phone/WhatsApp del cliente
}

export async function createLink(payload: LinkPayload): Promise<string> {
  const res = await post<{ code: string }>({ action: 'createLink', payload })
  return res.code
}

export async function getLink(code: string): Promise<LinkPayload> {
  const res = await post<{ payload: LinkPayload }>({ action: 'getLink', code })
  return res.payload
}

// ── BUSCAR LINK EXISTENTE POR RECIBO ─────────────────────
export interface ExistingLink {
  found: boolean
  code?: string
  monto?: string
  creado?: string
}

export async function findLinkByRecibo(receiptNumber: string): Promise<ExistingLink> {
  return post<ExistingLink>({ action: 'findLinkByRecibo', receiptNumber })
}

// ── LINKS PENDIENTES (SIN TIMBRAR) ──────────────────────
export interface PendingLink {
  code: string
  monto: string
  negocio: string
  recibo: string
  phone: string
  mesero: string
  fecha: string
  hora: string
  creado: string
  expira: string
}

export interface PendingLinksResult {
  pending: PendingLink[]
  diasRestantes: number
}

export async function getPendingLinks(): Promise<PendingLinksResult> {
  return post<PendingLinksResult>({ action: 'getPendingLinks' })
}

export interface ReminderResult {
  sent: boolean
  linkUrl: string
}

export async function sendLinkReminder(code: string, email?: string, baseUrl?: string): Promise<ReminderResult> {
  return post<ReminderResult>({
    action: 'sendLinkReminder',
    code,
    email,
    baseUrl: baseUrl || (window.location.origin + import.meta.env.BASE_URL),
  })
}

// ── ELIMINAR LINK ───────────────────────────────────────────
export async function deleteLink(code: string): Promise<{ deleted: boolean }> {
  return post<{ deleted: boolean }>({ action: 'deleteLink', code })
}
