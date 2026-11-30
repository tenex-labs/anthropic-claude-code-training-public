"use client"

import { Button } from "@/components/Button"
import * as Dialog from "@radix-ui/react-dialog"
import { Download, X } from "lucide-react"
import { useEffect, useState } from "react"

type Scope = "filtered" | "all"

const COLUMN_LABELS: Record<string, string> = {
  id: "Payment ID",
  created_at: "Created (UTC)",
  merchant: "Merchant",
  description: "Description",
  status: "Status",
  method: "Method",
  card_brand: "Card brand",
  last4: "Card last four",
  amount: "Amount",
  currency: "Currency",
}

/**
 * Export options for the payments table. The server validates every value;
 * this only builds the link. Column and scope choices are sent as query params
 * to the export route, which does the filtering through the shared builder.
 */
export function ExportDialog({
  columns,
  defaultColumns,
  query,
  filteredTotal,
}: {
  columns: string[]
  defaultColumns: string[]
  /** The page's current filter query string, without a leading `?`. */
  query: string
  filteredTotal: number
}) {
  const [selected, setSelected] = useState<string[]>(defaultColumns)
  const [scope, setScope] = useState<Scope>("filtered")
  const [allTotal, setAllTotal] = useState<number | null>(null)

  // "All payments" ignores the filters, so its count comes from the same
  // endpoint the table uses, with no filters.
  useEffect(() => {
    if (scope !== "all" || allTotal !== null) return
    let cancelled = false
    fetch("/api/payments?page=1")
      .then((response) => response.json())
      .then((body) => {
        if (!cancelled) setAllTotal(body.total)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [scope, allTotal])

  const toggle = (column: string) =>
    setSelected((current) =>
      current.includes(column)
        ? current.filter((name) => name !== column)
        : [...current, column],
    )

  const rowCount = scope === "all" ? allTotal : filteredTotal
  const canDownload = selected.length > 0

  // Keep the table's column order regardless of click order.
  const ordered = columns.filter((column) => selected.includes(column))
  const params = new URLSearchParams(scope === "filtered" ? query : "")
  params.set("scope", scope)
  params.set("columns", ordered.join(","))
  const href = `/api/payments/export?${params.toString()}`

  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <Button variant="secondary" className="w-full gap-2 py-1.5 sm:w-fit">
          <Download
            className="-ml-0.5 size-4 shrink-0 text-gray-400 dark:text-gray-600"
            aria-hidden="true"
          />
          Export
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-lg border border-gray-200 bg-white p-6 shadow-lg dark:border-gray-800 dark:bg-gray-950">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-semibold text-gray-900 dark:text-gray-50">
                Export payments
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-gray-500">
                Choose what goes in the file.
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label="Close"
              className="rounded p-1 text-gray-500 hover:text-gray-900 dark:hover:text-gray-50"
            >
              <X className="size-4" aria-hidden="true" />
            </Dialog.Close>
          </div>

          <fieldset className="mt-5">
            <legend className="text-sm font-medium text-gray-900 dark:text-gray-50">
              Scope
            </legend>
            <div className="mt-2 space-y-2 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="scope"
                  checked={scope === "filtered"}
                  onChange={() => setScope("filtered")}
                />
                Current filter
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="scope"
                  checked={scope === "all"}
                  onChange={() => setScope("all")}
                />
                All payments
              </label>
            </div>
          </fieldset>

          <fieldset className="mt-5">
            <legend className="text-sm font-medium text-gray-900 dark:text-gray-50">
              Columns
            </legend>
            <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
              {columns.map((column) => (
                <label key={column} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={selected.includes(column)}
                    onChange={() => toggle(column)}
                  />
                  {COLUMN_LABELS[column] ?? column}
                </label>
              ))}
            </div>
          </fieldset>

          <p className="mt-5 text-sm text-gray-500" aria-live="polite">
            {rowCount === null
              ? "Counting rows…"
              : `${rowCount.toLocaleString()} rows will be exported`}
          </p>
          {!canDownload && (
            <p className="mt-1 text-sm text-red-600" role="alert">
              Select at least one column.
            </p>
          )}

          <div className="mt-5 flex justify-end gap-2">
            <Dialog.Close asChild>
              <Button variant="secondary" className="py-1.5">
                Cancel
              </Button>
            </Dialog.Close>
            <Button
              className="py-1.5"
              disabled={!canDownload}
              asChild={canDownload}
            >
              {canDownload ? (
                <a href={href} download>
                  Download
                </a>
              ) : (
                <span>Download</span>
              )}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
