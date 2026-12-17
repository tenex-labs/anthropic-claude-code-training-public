import { merchantById } from "@/data/merchants"
import { Payment, PaymentStatus } from "@/data/types"
import { formatMoney } from "./money"

/**
 * CSV export for the payments table.
 *
 * Ops chooses the columns and the scope (NWP-101). Column names arrive from
 * the client, so they are checked against EXPORT_COLUMNS here before they
 * reach the serializer. The card last four is left out unless asked for, so a
 * file going to a merchant no longer needs editing by hand first.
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

/** What ships when no columns are named: everything except the card last four. */
export const DEFAULT_EXPORT_COLUMNS: readonly ExportColumn[] = EXPORT_COLUMNS.filter(
  (column) => column !== "last4",
)

function isExportColumn(name: string): name is ExportColumn {
  return (EXPORT_COLUMNS as readonly string[]).includes(name)
}

export type ColumnSelection =
  | { ok: true; columns: ExportColumn[] }
  | { ok: false; error: string }

/**
 * Turns the comma-separated `columns` parameter into a validated list.
 *
 * Missing parameter: the defaults. Present but empty: rejected, because an
 * export with no columns is a mistake rather than a request. Any name outside
 * EXPORT_COLUMNS: rejected. Valid names keep the order they were given in,
 * and a repeated name is written once.
 */
export function parseExportColumns(raw: string | null): ColumnSelection {
  if (raw === null) return { ok: true, columns: [...DEFAULT_EXPORT_COLUMNS] }

  const names = raw
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean)
  if (names.length === 0) {
    return { ok: false, error: "Choose at least one column to export." }
  }

  const columns = new Set<ExportColumn>()
  for (const name of names) {
    if (!isExportColumn(name)) {
      return {
        ok: false,
        error: `Unknown export column. Allowed columns: ${EXPORT_COLUMNS.join(", ")}.`,
      }
    }
    columns.add(name)
  }
  return { ok: true, columns: [...columns] }
}

export type ExportScope = "filtered" | "all"

/** `filtered` when missing, `null` for anything that is not a known scope. */
export function parseExportScope(raw: string | null): ExportScope | null {
  if (raw === null || raw === "filtered") return "filtered"
  if (raw === "all") return "all"
  return null
}

export type ExportScopeLabel = "all" | "filtered" | PaymentStatus

/**
 * The scope part of the filename. Built only from the validated scope and
 * status, never from raw client input, so nothing a user types reaches it.
 */
export function exportScopeLabel(
  scope: ExportScope,
  status: PaymentStatus | "all" | undefined,
): ExportScopeLabel {
  if (scope === "all") return "all"
  if (status && status !== "all") return status
  return "filtered"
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

export function exportFilename(
  date = new Date(),
  label?: ExportScopeLabel,
): string {
  const day = date.toISOString().slice(0, 10)
  return label ? `payments-${label}-${day}.csv` : `payments-${day}.csv`
}
