"use client"

import { Button } from "@/components/Button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/Dialog"
import type { ExportColumn } from "@/lib/csv"
import { cx, focusRing } from "@/lib/utils"
import { Download } from "lucide-react"
import { useState } from "react"

const LABELS: Record<ExportColumn, string> = {
  id: "Payment ID",
  created_at: "Date (UTC)",
  merchant: "Merchant",
  description: "Description",
  status: "Status",
  method: "Method",
  card_brand: "Card brand",
  last4: "Card last four",
  amount: "Amount",
  currency: "Currency",
}

type Scope = "current" | "all"

type ExportOptionsProps = {
  columns: readonly ExportColumn[]
  defaultColumns: readonly ExportColumn[]
  /** The filters the page applied, so the file matches the count shown. */
  filterQuery: string
  counts: Record<Scope, number>
}

export function ExportDialog(props: ExportOptionsProps) {
  const [open, setOpen] = useState(false)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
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
        {/* Mounted per opening, so card last four is off again every time. */}
        <ExportOptions {...props} onDownload={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}

function ExportOptions({
  columns,
  defaultColumns,
  filterQuery,
  counts,
  onDownload,
}: ExportOptionsProps & { onDownload: () => void }) {
  const [selected, setSelected] = useState(() => new Set(defaultColumns))
  const [scope, setScope] = useState<Scope>("current")

  const count = counts[scope]
  const canDownload = selected.size > 0 && count > 0

  const toggle = (column: ExportColumn) => {
    const next = new Set(selected)
    if (!next.delete(column)) next.add(column)
    setSelected(next)
  }

  const query = new URLSearchParams(scope === "current" ? filterQuery : "")
  query.set("scope", scope)
  query.set("columns", columns.filter((c) => selected.has(c)).join(","))

  const summary =
    selected.size === 0
      ? "Choose at least one column."
      : count === 0
        ? "No payments match the current filter."
        : `${count.toLocaleString("en-US")} ${count === 1 ? "row" : "rows"}, ${selected.size} ${selected.size === 1 ? "column" : "columns"}`

  return (
    <>
      <DialogTitle>Export payments</DialogTitle>
      <DialogDescription>
        Choose what goes in the CSV file.
      </DialogDescription>

      <fieldset className="mt-6">
        <legend className="text-sm font-medium text-gray-900 dark:text-gray-50">
          Payments to include
        </legend>
        <div className="mt-2 space-y-2">
          {(["current", "all"] as const).map((value) => (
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
                className={cx("size-4 accent-blue-500", focusRing)}
              />
              {value === "current" ? "Current filter" : "All payments"}
              <span className="tabular-nums text-gray-500">
                ({counts[value].toLocaleString("en-US")})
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
                checked={selected.has(column)}
                onChange={() => toggle(column)}
                className={cx("size-4 accent-blue-500", focusRing)}
              />
              {LABELS[column]}
            </label>
          ))}
        </div>
        <p className="mt-3 text-sm text-gray-500">
          Leave Card last four off for files going to a merchant.
        </p>
      </fieldset>

      <div className="mt-6 flex flex-col gap-3 border-t border-gray-200 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-gray-900">
        <p role="status" className="text-sm tabular-nums text-gray-500">
          {summary}
        </p>
        <div className="flex gap-2">
          <DialogClose asChild>
            <Button variant="secondary">Cancel</Button>
          </DialogClose>
          {canDownload ? (
            <Button asChild>
              <a
                href={`/api/payments/export?${query.toString()}`}
                // Close after the click has started the download.
                onClick={() => setTimeout(onDownload)}
              >
                Download
              </a>
            </Button>
          ) : (
            <Button disabled>Download</Button>
          )}
        </div>
      </div>
    </>
  )
}
