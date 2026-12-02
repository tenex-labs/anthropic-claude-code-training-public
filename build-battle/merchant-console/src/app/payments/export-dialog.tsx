"use client"

import { Button } from "@/components/Button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/Dialog"
import type { ExportColumn } from "@/lib/csv"
import { Download } from "lucide-react"
import { useEffect, useState } from "react"

type Scope = "filter" | "all"

const COLUMN_LABELS: Record<ExportColumn, string> = {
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

type Count =
  | { state: "loading" }
  | { state: "ready"; total: number }
  | { state: "error" }

/**
 * Export options for the payments table (NWP-101).
 *
 * This only gathers choices. The file is built by GET /api/payments/export,
 * which validates the columns and scope and runs the shared query builder,
 * so the export covers every matching payment, not the page on screen.
 */
export function ExportDialog({
  columns,
  defaultColumns,
  filterQuery,
}: {
  /** Every exportable column, in file order. */
  columns: readonly ExportColumn[]
  /** Pre-selected columns. Excludes the card last four. */
  defaultColumns: readonly ExportColumn[]
  /** The table's current filters as a query string, without `page`. */
  filterQuery: string
}) {
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<ExportColumn[]>([...defaultColumns])
  const [scope, setScope] = useState<Scope>("filter")
  const [count, setCount] = useState<Count>({ state: "loading" })

  // Row count before download, from the same builder the export uses.
  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    setCount({ state: "loading" })
    const query = scope === "all" ? "" : filterQuery
    fetch(`/api/payments${query ? `?${query}` : ""}`, {
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status))
        return response.json() as Promise<{ total: number }>
      })
      .then(({ total }) => setCount({ state: "ready", total }))
      .catch((error: unknown) => {
        if ((error as Error).name !== "AbortError") setCount({ state: "error" })
      })
    return () => controller.abort()
  }, [open, scope, filterQuery])

  const toggle = (column: ExportColumn, checked: boolean) => {
    setSelected((current) =>
      checked
        ? // Keep file order regardless of click order.
          columns.filter((c) => c === column || current.includes(c))
        : current.filter((c) => c !== column),
    )
  }

  const downloadParams = new URLSearchParams(scope === "all" ? "" : filterQuery)
  downloadParams.set("scope", scope)
  downloadParams.set("columns", selected.join(","))
  const downloadHref = `/api/payments/export?${downloadParams.toString()}`
  const canDownload = selected.length > 0

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Every export starts from the safe defaults, so a last-four choice
        // made for an internal file never carries over to the next one.
        if (next) {
          setSelected([...defaultColumns])
          setScope("filter")
        }
        setOpen(next)
      }}
    >
      <DialogTrigger asChild>
        <Button variant="secondary" className="w-full gap-2 py-1.5 sm:w-fit">
          <Download
            className="-ml-0.5 size-4 shrink-0 text-gray-400 dark:text-gray-600"
            aria-hidden="true"
          />
          Export
        </Button>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Export payments</DialogTitle>
          <DialogDescription>
            Choose what goes into the CSV. Card last four is off by default
            because these files often go to merchants.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-6 flex flex-col gap-6">
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium text-gray-900 dark:text-gray-50">
              Payments to include
            </legend>
            {(
              [
                ["filter", "Current filter"],
                ["all", "All payments"],
              ] as const
            ).map(([value, label]) => (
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
              </label>
            ))}
            <p
              className="mt-1 text-sm tabular-nums text-gray-500"
              aria-live="polite"
            >
              {count.state === "loading" && "Counting payments…"}
              {count.state === "error" &&
                "Couldn't count payments. The export will still work."}
              {count.state === "ready" &&
                `${count.total.toLocaleString()} ${count.total === 1 ? "payment" : "payments"} will be exported.`}
            </p>
          </fieldset>

          <fieldset>
            <legend className="mb-2 text-sm font-medium text-gray-900 dark:text-gray-50">
              Columns
            </legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {columns.map((column) => (
                <label
                  key={column}
                  className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300"
                >
                  <input
                    type="checkbox"
                    name="export-columns"
                    value={column}
                    checked={selected.includes(column)}
                    onChange={(event) => toggle(column, event.target.checked)}
                    className="size-4 rounded accent-blue-500"
                  />
                  {COLUMN_LABELS[column]}
                </label>
              ))}
            </div>
            {!canDownload && (
              <p className="mt-3 text-sm text-red-600 dark:text-red-500">
                Choose at least one column to download.
              </p>
            )}
          </fieldset>
        </div>

        <DialogFooter className="mt-6">
          <DialogClose asChild>
            <Button variant="secondary">Cancel</Button>
          </DialogClose>
          {canDownload ? (
            <Button asChild>
              <a href={downloadHref} onClick={() => setOpen(false)}>
                Download CSV
              </a>
            </Button>
          ) : (
            <Button disabled>Download CSV</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
