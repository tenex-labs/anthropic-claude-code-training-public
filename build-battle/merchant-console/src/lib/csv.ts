import { merchantById } from "@/data/merchants"
import { PaymentFilters, PaymentStatus, Payment } from "@/data/types"
import { formatMoney } from "./money"

/**
 * CSV export for the payments table.
 *
 * `EXPORT_COLUMNS` is the allowlist: every column ops may ask for. What
 * ships by default is `DEFAULT_EXPORT_COLUMNS`, which leaves the card last
 * four out, because most of these files end up in front of a merchant.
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

/** What an export contains when nobody asks for anything else. */
export const DEFAULT_EXPORT_COLUMNS: readonly ExportColumn[] =
  EXPORT_COLUMNS.filter((column) => column !== "last4")

export const EXPORT_SCOPES = ["filter", "all"] as const

export type ExportScope = (typeof EXPORT_SCOPES)[number]

export type ColumnSelection =
  | { ok: true; columns: ExportColumn[] }
  | { ok: false; message: string }

function isExportColumn(name: string): name is ExportColumn {
  return (EXPORT_COLUMNS as readonly string[]).includes(name)
}

/**
 * Turn the client's `columns` parameter into a checked column list.
 *
 * Absent means "use the default". Anything present is split on commas and
 * every name must be on the allowlist; one unknown name rejects the whole
 * request, so a typo never produces a quietly different file. Order is the
 * order requested, with repeats dropped. Messages are safe to show a user
 * and never echo the input back.
 */
export function parseExportColumns(raw: string | null): ColumnSelection {
  if (raw === null) return { ok: true, columns: [...DEFAULT_EXPORT_COLUMNS] }

  const names = raw
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean)

  if (names.length === 0) {
    return { ok: false, message: "Choose at least one column to export." }
  }

  const columns: ExportColumn[] = []
  for (const name of names) {
    if (!isExportColumn(name)) {
      return {
        ok: false,
        message: `Unknown export column. Available columns: ${EXPORT_COLUMNS.join(", ")}.`,
      }
    }
    if (!columns.includes(name)) columns.push(name)
  }

  // Every amount travels with its currency code.
  if (columns.includes("amount") && !columns.includes("currency")) {
    return {
      ok: false,
      message: "The amount column needs the currency column alongside it.",
    }
  }

  return { ok: true, columns }
}

/** Absent means the current filter. Anything else must be on the list. */
export function parseExportScope(raw: string | null): ExportScope | null {
  if (raw === null) return "filter"
  return (EXPORT_SCOPES as readonly string[]).includes(raw)
    ? (raw as ExportScope)
    : null
}

export type ExportLabel = PaymentStatus | "filtered" | "all"

/**
 * The scope part of the filename. Built only from allowlisted values: a
 * status that has been through `parseFilters`, or a fixed word. Search text
 * and merchant ids never reach a filename.
 */
export function exportLabel(
  scope: ExportScope,
  filters: PaymentFilters,
): ExportLabel {
  if (scope === "all") return "all"
  if (filters.status && filters.status !== "all") return filters.status
  const narrowed =
    filters.merchantId || filters.search?.trim() || filters.from || filters.to
  return narrowed ? "filtered" : "all"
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

/** `payments-disputed-2026-08-13.csv`. The date is the UTC day. */
export function exportFilename(date = new Date(), label?: ExportLabel): string {
  const day = date.toISOString().slice(0, 10)
  return label ? `payments-${label}-${day}.csv` : `payments-${day}.csv`
}
