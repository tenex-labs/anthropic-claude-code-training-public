import { merchantById } from "@/data/merchants"
import { Payment } from "@/data/types"
import { formatMoney } from "./money"

/**
 * CSV export for the payments table.
 *
 * The column set is fixed. Ops has asked for control over it — that is
 * NWP-101 — but today everyone gets every column, including the card
 * last four, whether or not the file is going to a merchant.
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

/** What ships when the client does not choose. Card last-four is opt-in. */
export const DEFAULT_EXPORT_COLUMNS: readonly ExportColumn[] =
  EXPORT_COLUMNS.filter((column) => column !== "last4")

export const EXPORT_SCOPES = ["filter", "all"] as const
export type ExportScope = (typeof EXPORT_SCOPES)[number]

export type ColumnSelection =
  | { ok: true; columns: ExportColumn[] }
  | { ok: false; error: string }

/**
 * Validate a client-supplied `columns` param (comma separated) against
 * EXPORT_COLUMNS. Keeps the requested order. A missing param means the
 * defaults; an empty one, an unknown name, or a repeat is rejected.
 */
export function parseExportColumns(
  param: string | null | undefined,
): ColumnSelection {
  if (param === null || param === undefined) {
    return { ok: true, columns: [...DEFAULT_EXPORT_COLUMNS] }
  }
  if (param.trim() === "") {
    return { ok: false, error: "Select at least one column to export." }
  }

  const columns: ExportColumn[] = []
  for (const name of param.split(",").map((part) => part.trim())) {
    if (!(EXPORT_COLUMNS as readonly string[]).includes(name)) {
      return { ok: false, error: "Unknown export column." }
    }
    if (columns.includes(name as ExportColumn)) {
      return { ok: false, error: "Each column can be selected only once." }
    }
    columns.push(name as ExportColumn)
  }
  return { ok: true, columns }
}

/** Validate a client-supplied `scope` param. Missing means the current filter. */
export function parseExportScope(
  param: string | null | undefined,
): ExportScope | null {
  if (param === null || param === undefined) return "filter"
  return (EXPORT_SCOPES as readonly string[]).includes(param)
    ? (param as ExportScope)
    : null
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
 * `label` names the scope, e.g. "disputed" or "all". Callers pass allowlisted
 * values; anything that is not a plain lowercase word is dropped regardless.
 */
export function exportFilename(date = new Date(), label?: string): string {
  const day = date.toISOString().slice(0, 10)
  const part = label && /^[a-z_]+$/.test(label) ? `-${label}` : ""
  return `payments${part}-${day}.csv`
}
