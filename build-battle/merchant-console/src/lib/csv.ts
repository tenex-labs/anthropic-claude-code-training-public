import { merchantById } from "@/data/merchants"
import { Payment } from "@/data/types"
import { formatMoney } from "./money"

/**
 * CSV export for the payments table.
 *
 * Ops chooses the columns and the scope (NWP-101). Column names and scope
 * arrive from the client, so they are checked here against allowlists before
 * they reach the serializer or the filename. Nothing from the client is ever
 * used as a column name directly.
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

/** What ops gets unless they ask otherwise: everything except the card last four. */
export const DEFAULT_EXPORT_COLUMNS: readonly ExportColumn[] = EXPORT_COLUMNS.filter(
  (column) => column !== "last4",
)

export const EXPORT_SCOPES = ["current", "all"] as const
export type ExportScope = (typeof EXPORT_SCOPES)[number]

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string }

function isExportColumn(value: string): value is ExportColumn {
  return (EXPORT_COLUMNS as readonly string[]).includes(value)
}

/**
 * Reads the `columns` query parameter: a comma-separated list such as
 * `id,amount,currency`.
 *
 * - Missing parameter: the default columns (last four excluded).
 * - Present but empty: rejected. An export with no columns is not a file.
 * - Any name not in EXPORT_COLUMNS, or a repeated name: rejected.
 *
 * The result keeps the order the client asked for.
 */
export function parseExportColumns(raw: string | null): Parsed<ExportColumn[]> {
  if (raw === null) return { ok: true, value: [...DEFAULT_EXPORT_COLUMNS] }

  const requested = raw
    .split(",")
    .map((name) => name.trim())
    .filter((name) => name.length > 0)

  if (requested.length === 0) {
    return { ok: false, error: "Choose at least one column to export." }
  }

  const columns: ExportColumn[] = []
  for (const name of requested) {
    if (!isExportColumn(name)) {
      return { ok: false, error: "One of the requested columns is not available for export." }
    }
    if (columns.includes(name)) {
      return { ok: false, error: "Each column can only be requested once." }
    }
    columns.push(name)
  }
  return { ok: true, value: columns }
}

/** Reads the `scope` query parameter. Missing means the current filter. */
export function parseExportScope(raw: string | null): Parsed<ExportScope> {
  if (raw === null || raw === "") return { ok: true, value: "current" }
  if ((EXPORT_SCOPES as readonly string[]).includes(raw)) {
    return { ok: true, value: raw as ExportScope }
  }
  return { ok: false, error: "Scope must be current or all." }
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
 * `payments-<label>-<UTC date>.csv`, or `payments-<UTC date>.csv` with no label.
 *
 * The label must come from validated values only (a scope or a status from an
 * allowlist), never from raw client input. Anything outside lowercase letters,
 * digits, `-` and `_` is dropped as a second line of defence.
 */
export function exportFilename(date = new Date(), label?: string): string {
  const day = date.toISOString().slice(0, 10)
  const safe = (label ?? "").toLowerCase().replace(/[^a-z0-9_-]/g, "")
  return safe ? `payments-${safe}-${day}.csv` : `payments-${day}.csv`
}
