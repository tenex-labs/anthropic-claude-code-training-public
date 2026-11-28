import { merchantById } from "@/data/merchants"
import { Payment } from "@/data/types"
import { EXPORT_COLUMNS, ExportColumn } from "./export-options"
import { formatMoney } from "./money"

/**
 * CSV serializer for the payments export. Server-only: it resolves merchant
 * names from data modules. The export's options (columns, scope, filename,
 * validation) live in `export-options.ts`, which the browser can import, and
 * are re-exported here so server callers have one place to look.
 */

export * from "./export-options"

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
