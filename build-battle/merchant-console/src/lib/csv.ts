import { merchantById } from "@/data/merchants"
import { Payment, PaymentStatus } from "@/data/types"
import { formatMoney } from "./money"

/**
 * CSV export for the payments table.
 *
 * Ops picks the columns and the scope (NWP-101). Column names come from the
 * client, so the route checks them against EXPORT_COLUMNS with
 * parseExportColumns before anything reaches the file. The card last four is
 * off unless asked for.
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

/** What the export ships when the client names no columns: everything but the card last four. */
export const DEFAULT_EXPORT_COLUMNS: readonly ExportColumn[] = EXPORT_COLUMNS.filter(
  (column) => column !== "last4",
)

export const EXPORT_SCOPES = ["filter", "all"] as const

export type ExportScope = (typeof EXPORT_SCOPES)[number]

/**
 * Reads the comma-separated `columns` query value against the allowlist.
 *
 * Absent (null) means the defaults. Otherwise the requested order is kept,
 * duplicates are dropped, and any name outside EXPORT_COLUMNS is returned in
 * `invalid` for the route to reject. An empty value parses to no columns.
 */
export function parseExportColumns(raw: string | null): {
  columns: ExportColumn[]
  invalid: string[]
} {
  if (raw === null) return { columns: [...DEFAULT_EXPORT_COLUMNS], invalid: [] }

  const columns: ExportColumn[] = []
  const invalid: string[] = []
  for (const piece of raw.split(",")) {
    const name = piece.trim()
    if (!name) continue
    if ((EXPORT_COLUMNS as readonly string[]).includes(name)) {
      const column = name as ExportColumn
      if (!columns.includes(column)) columns.push(column)
    } else if (!invalid.includes(name)) {
      invalid.push(name)
    }
  }
  return { columns, invalid }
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
 * `payments-<label>-<YYYY-MM-DD>.csv`, dated in UTC. The label is "all" for
 * every payment, the status when the filter is one, and "filtered" otherwise.
 * `status` must come from parseFilters, which has already allowlisted it.
 */
export function exportFilename(
  options: { scope: ExportScope; status?: PaymentStatus | "all" } = {
    scope: "filter",
  },
  date = new Date(),
): string {
  const label =
    options.scope === "all"
      ? "all"
      : options.status && options.status !== "all"
        ? options.status
        : "filtered"
  return `payments-${label}-${date.toISOString().slice(0, 10)}.csv`
}
