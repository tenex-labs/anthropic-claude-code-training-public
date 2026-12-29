import { merchantById } from "@/data/merchants"
import { Payment, PaymentStatus } from "@/data/types"
import { formatMoney } from "./money"

/**
 * CSV export for the payments table.
 *
 * Ops picks the columns. The card last four is available but off by default,
 * because these files are often sent on to a merchant.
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

/** What an export contains unless someone asks for more. */
export const DEFAULT_EXPORT_COLUMNS: readonly ExportColumn[] =
  EXPORT_COLUMNS.filter((column) => column !== "last4")

/**
 * Check a comma-separated column list from the client against the allowlist.
 * Keeps the requested order and drops repeats. A missing list means the
 * defaults; an empty one is an error, never an empty file.
 */
export function parseExportColumns(
  param: string | null,
): { columns: readonly ExportColumn[] } | { error: string } {
  if (param === null) return { columns: DEFAULT_EXPORT_COLUMNS }
  if (param === "") return { error: "Choose at least one column to export." }

  const columns = new Set<ExportColumn>()
  for (const name of param.split(",")) {
    const column = EXPORT_COLUMNS.find((allowed) => allowed === name)
    if (!column) return { error: "The export includes an unknown column." }
    columns.add(column)
  }
  return { columns: [...columns] }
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

/** `label` is chosen by the server. Never pass client text through. */
export function exportFilename(
  date = new Date(),
  label?: PaymentStatus | "all" | "filtered",
): string {
  const day = date.toISOString().slice(0, 10)
  return label ? `payments-${label}-${day}.csv` : `payments-${day}.csv`
}
