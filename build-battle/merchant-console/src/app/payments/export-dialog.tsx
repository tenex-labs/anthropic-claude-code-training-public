"use client"

import { Button } from "@/components/Button"
import { cx, focusRing } from "@/lib/utils"
import * as DialogPrimitives from "@radix-ui/react-dialog"
import { RiCloseLine } from "@remixicon/react"
import { Download } from "lucide-react"
import { useState } from "react"

/**
 * Export options for the payments table (NWP-101).
 *
 * The choices here only build the request URL. The route handler checks the
 * columns and scope against its own allowlist, so nothing in this component
 * is the enforcement. Column ids arrive as props from the server page so this
 * client bundle does not pull in the CSV module.
 */

const COLUMN_LABELS: Record<string, string> = {
  id: "Payment ID",
  created_at: "Created",
  merchant: "Merchant",
  description: "Description",
  status: "Status",
  method: "Method",
  card_brand: "Card brand",
  last4: "Card last four",
  amount: "Amount",
  currency: "Currency",
}

type Scope = "filtered" | "all"

const countFormat = new Intl.NumberFormat("en-US")

export function ExportDialog({
  query,
  filteredCount,
  allCount,
  columns,
  defaultColumns,
}: {
  /** The current filters as a query string, without the page number. */
  query: string
  filteredCount: number
  allCount: number
  /** Every exportable column, in file order. */
  columns: string[]
  /** Columns ticked when the dialog opens. */
  defaultColumns: string[]
}) {
  const [open, setOpen] = useState(false)
  const [scope, setScope] = useState<Scope>("filtered")
  const [selected, setSelected] = useState<string[]>(defaultColumns)

  const onOpenChange = (next: boolean) => {
    if (next) {
      setScope("filtered")
      setSelected(defaultColumns)
    }
    setOpen(next)
  }

  const toggle = (column: string, checked: boolean) =>
    setSelected((current) =>
      checked ? [...current, column] : current.filter((c) => c !== column),
    )

  // Keep file order regardless of the order boxes were ticked in.
  const ordered = columns.filter((column) => selected.includes(column))
  const rowCount = scope === "all" ? allCount : filteredCount

  const params = new URLSearchParams(query)
  params.set("scope", scope)
  params.set("columns", ordered.join(","))
  const href = `/api/payments/export?${params.toString()}`

  return (
    <DialogPrimitives.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitives.Trigger asChild>
        <Button variant="secondary" className="w-full gap-2 py-1.5 sm:w-fit">
          <Download
            className="-ml-0.5 size-4 shrink-0 text-gray-400 dark:text-gray-600"
            aria-hidden="true"
          />
          Export
        </Button>
      </DialogPrimitives.Trigger>

      <DialogPrimitives.Portal>
        <DialogPrimitives.Overlay className="fixed inset-0 z-50 bg-black/30 data-[state=open]:animate-dialogOverlayShow" />
        <DialogPrimitives.Content
          className={cx(
            "fixed top-1/2 left-1/2 z-50 w-[95vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-md border p-6 shadow-lg",
            "border-gray-200 bg-white dark:border-gray-900 dark:bg-[#090E1A]",
            focusRing,
          )}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <DialogPrimitives.Title className="text-base font-semibold text-gray-900 dark:text-gray-50">
                Export payments
              </DialogPrimitives.Title>
              <DialogPrimitives.Description className="mt-1 text-sm text-gray-500">
                Choose what goes into the CSV file.
              </DialogPrimitives.Description>
            </div>
            <DialogPrimitives.Close asChild>
              <Button
                variant="ghost"
                className="aspect-square p-1"
                aria-label="Close"
              >
                <RiCloseLine className="size-5" aria-hidden="true" />
              </Button>
            </DialogPrimitives.Close>
          </div>

          <fieldset className="mt-6">
            <legend className="text-sm font-medium text-gray-900 dark:text-gray-50">
              Payments to include
            </legend>
            <div className="mt-2 space-y-2">
              {(
                [
                  ["filtered", "Current filter", filteredCount],
                  ["all", "All payments", allCount],
                ] as const
              ).map(([value, label, count]) => (
                <label
                  key={value}
                  className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300"
                >
                  <input
                    type="radio"
                    name="export-scope"
                    value={value}
                    checked={scope === value}
                    onChange={() => setScope(value)}
                    className="size-4 accent-blue-500"
                  />
                  {label}
                  <span className="text-gray-500 tabular-nums">
                    ({countFormat.format(count)})
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="mt-6">
            <legend className="text-sm font-medium text-gray-900 dark:text-gray-50">
              Columns
            </legend>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {columns.map((column) => (
                <label
                  key={column}
                  className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300"
                >
                  <input
                    type="checkbox"
                    checked={selected.includes(column)}
                    onChange={(event) => toggle(column, event.target.checked)}
                    className="size-4 accent-blue-500"
                  />
                  {COLUMN_LABELS[column] ?? column}
                </label>
              ))}
            </div>
            {ordered.length === 0 && (
              <p className="mt-2 text-sm text-red-600 dark:text-red-500" role="alert">
                Choose at least one column to export.
              </p>
            )}
          </fieldset>

          <div className="mt-6 flex items-center justify-between gap-4 border-t border-gray-200 pt-4 dark:border-gray-900">
            <p className="text-sm text-gray-500 tabular-nums" aria-live="polite">
              {countFormat.format(rowCount)} {rowCount === 1 ? "row" : "rows"}
            </p>
            <div className="flex gap-2">
              <DialogPrimitives.Close asChild>
                <Button variant="secondary">Cancel</Button>
              </DialogPrimitives.Close>
              {ordered.length === 0 ? (
                <Button variant="primary" disabled>
                  Download
                </Button>
              ) : (
                <Button variant="primary" asChild>
                  <a href={href} download onClick={() => setOpen(false)}>
                    Download
                  </a>
                </Button>
              )}
            </div>
          </div>
        </DialogPrimitives.Content>
      </DialogPrimitives.Portal>
    </DialogPrimitives.Root>
  )
}
