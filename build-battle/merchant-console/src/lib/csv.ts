import { merchantById } from "@/data/merchants"
import { Payment, PaymentFilters } from "@/data/types"
import { formatMoney } from "./money"

/**
 * CSV export for the payments table.
 *
 * Ops chooses the columns. Card last four is available but never included
 * unless it is asked for, because these files get sent to merchants.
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

export const DEFAULT_EXPORT_COLUMNS: readonly ExportColumn[] =
  EXPORT_COLUMNS.filter((column) => column !== "last4")

/**
 * Turns the client's comma-separated `columns` param into a checked list, in
 * the order requested. Omitting the param gives the defaults. An empty
 * selection or any unknown name gives null, which callers must reject.
 */
export function parseExportColumns(
  param: string | null,
): readonly ExportColumn[] | null {
  if (param === null) return DEFAULT_EXPORT_COLUMNS

  const columns: ExportColumn[] = []
  for (const name of param.split(",")) {
    const column = EXPORT_COLUMNS.find((known) => known === name)
    if (!column) return null
    if (!columns.includes(column)) columns.push(column)
  }
  return columns
}

export type ExportScope = "filtered" | "all"

export function parseExportScope(param: string | null): ExportScope | null {
  if (param === null) return "filtered"
  return param === "filtered" || param === "all" ? param : null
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
 * Names what is in the file without repeating free text from the client:
 * search terms and merchant ids only ever show up as "filtered".
 */
export function exportLabel(
  scope: ExportScope,
  filters: Pick<
    PaymentFilters,
    "status" | "merchantId" | "search" | "from" | "to"
  >,
): string {
  if (scope === "all") return "all"

  const { status, merchantId, search, from, to } = filters
  const parts: string[] = []
  if (status && status !== "all") parts.push(status)
  if (merchantId || search?.trim() || from || to) parts.push("filtered")
  return parts.join("-") || "all"
}

export function exportFilename(date = new Date(), label?: string): string {
  const day = date.toISOString().slice(0, 10)
  return label ? `payments-${label}-${day}.csv` : `payments-${day}.csv`
}
