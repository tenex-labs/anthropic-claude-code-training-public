import { merchantById } from "@/data/merchants"
import { Payment } from "@/data/types"
import { formatMoney } from "./money"

/**
 * CSV export for the payments table.
 *
 * Ops chooses the columns and the scope (NWP-101). Both arrive from the
 * client, so `parseExportOptions` checks them against an allowlist before
 * they reach a query or a filename. The card last four is off unless
 * someone asks for it, because these files go to merchants.
 */

export const EXPORT_COLUMNS = [
  "id",
  "created_at",
  "merchant",
  "description",
  "status",
  "method",
  "card_brand",
  "last4",
  "amount",
  "currency",
] as const

export type ExportColumn = (typeof EXPORT_COLUMNS)[number]

/** What ships when nobody picks columns: everything except the card last four. */
export const DEFAULT_EXPORT_COLUMNS: readonly ExportColumn[] = EXPORT_COLUMNS.filter(
  (column) => column !== "last4",
)

export const EXPORT_SCOPES = ["filtered", "all"] as const

export type ExportScope = (typeof EXPORT_SCOPES)[number]

export type ExportOptions =
  | { ok: true; columns: ExportColumn[]; scope: ExportScope }
  | { ok: false; message: string }

const isExportColumn = (value: string): value is ExportColumn =>
  (EXPORT_COLUMNS as readonly string[]).includes(value)

/**
 * Reads `columns` (comma-separated) and `scope` from the request and checks
 * both against their allowlists. Requested column order is kept; duplicates
 * are dropped. No `columns` param means the defaults; an empty one is an
 * error, so the export never produces a file with no columns.
 */
export function parseExportOptions(params: URLSearchParams): ExportOptions {
  const rawScope = params.get("scope") ?? "filtered"
  if (!(EXPORT_SCOPES as readonly string[]).includes(rawScope)) {
    return { ok: false, message: 'Unknown export scope. Use "filtered" or "all".' }
  }
  const scope = rawScope as ExportScope

  const rawColumns = params.get("columns")
  if (rawColumns === null) {
    return { ok: true, columns: [...DEFAULT_EXPORT_COLUMNS], scope }
  }

  const requested = rawColumns
    .split(",")
    .map((column) => column.trim())
    .filter(Boolean)
  if (requested.length === 0) {
    return { ok: false, message: "Choose at least one column." }
  }

  const unknown = requested.filter((column) => !isExportColumn(column))
  if (unknown.length > 0) {
    return { ok: false, message: `Unknown export column: ${unknown.join(", ")}.` }
  }

  const columns = [...new Set(requested)] as ExportColumn[]
  return { ok: true, columns, scope }
}

function escapeCell(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`
  return value
}

function cell(payment: Payment, column: ExportColumn): string {
  switch (column) {
    case "id":
      return payment.id
    case "created_at":
      return payment.createdAt
    case "merchant":
      return merchantById(payment.merchantId)?.name ?? payment.merchantId
    case "description":
      return payment.description
    case "status":
      return payment.status
    case "method":
      return payment.method
    case "card_brand":
      return payment.cardBrand ?? ""
    case "last4":
      return payment.last4 ?? ""
    case "amount":
      return formatMoney(payment.amount, payment.currency)
    case "currency":
      return payment.currency
  }
}

export function toCsv(
  payments: Payment[],
  columns: readonly ExportColumn[] = EXPORT_COLUMNS,
): string {
  const header = columns.join(",")
  const rows = payments.map((payment) =>
    columns.map((column) => escapeCell(cell(payment, column))).join(","),
  )
  return [header, ...rows].join("\n")
}

/**
 * `payments-<label>-YYYY-MM-DD.csv`, UTC date. The label names the scope
 * ("all", a status such as "disputed", or "filtered") and must come from an
 * allowlisted value, never straight from the client.
 */
export function exportFilename(date = new Date(), label?: string): string {
  const day = date.toISOString().slice(0, 10)
  return label ? `payments-${label}-${day}.csv` : `payments-${day}.csv`
}
