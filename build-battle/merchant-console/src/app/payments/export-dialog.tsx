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
import {
  DEFAULT_EXPORT_COLUMNS,
  EXPORT_COLUMNS,
  ExportColumn,
  ExportScope,
} from "@/lib/csv"
import { Download } from "lucide-react"
import { useState } from "react"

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

const SCOPE_LABELS: Record<ExportScope, string> = {
  filter: "Current filter",
  all: "All payments",
}

const controlStyles =
  "size-4 shrink-0 border-gray-300 text-blue-600 focus:ring-2 focus:ring-blue-200 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-950 dark:focus:ring-blue-700/30"

const legendStyles = "text-sm font-medium text-gray-900 dark:text-gray-50"

const optionStyles =
  "flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300"

/**
 * The options dialog behind the Export button.
 *
 * It only builds a URL. The server validates the column names and produces
 * the file from the query builder, so the download holds every matching
 * payment rather than the page on screen. Row counts arrive as props from
 * the page, which already has them.
 */
export function ExportDialog({
  filterQuery,
  filterCount,
  allCount,
}: {
  /** The active filters as a query string, without `page`. */
  filterQuery: string
  filterCount: number
  allCount: number
}) {
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<ReadonlySet<ExportColumn>>(
    () => new Set(DEFAULT_EXPORT_COLUMNS),
  )
  const [scope, setScope] = useState<ExportScope>("filter")

  const onOpenChange = (next: boolean) => {
    // Every open starts from the safe defaults, last four off.
    if (next) {
      setSelected(new Set(DEFAULT_EXPORT_COLUMNS))
      setScope("filter")
    }
    setOpen(next)
  }

  const toggle = (column: ExportColumn, checked: boolean) => {
    const next = new Set(selected)
    if (checked) next.add(column)
    else next.delete(column)
    // An amount always travels with its currency.
    if (next.has("amount")) next.add("currency")
    setSelected(next)
  }

  // Allowlist order, so the file's columns do not depend on click order.
  const columns = EXPORT_COLUMNS.filter((column) => selected.has(column))
  const counts: Record<ExportScope, number> = {
    filter: filterCount,
    all: allCount,
  }
  const rowCount = counts[scope]

  const query = new URLSearchParams(scope === "filter" ? filterQuery : "")
  query.set("scope", scope)
  query.set("columns", columns.join(","))
  const href = `/api/payments/export?${query.toString()}`

  const countLabel = (count: number) =>
    `${count.toLocaleString("en-US")} ${count === 1 ? "payment" : "payments"}`

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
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
            Choose what goes in the CSV. Card last four is left out unless you
            add it.
          </DialogDescription>
        </DialogHeader>

        <fieldset className="mt-6">
          <legend className={legendStyles}>Columns</legend>
          <div className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
            {EXPORT_COLUMNS.map((column) => {
              const locked = column === "currency" && selected.has("amount")
              return (
                <label key={column} className={optionStyles}>
                  <input
                    type="checkbox"
                    name="columns"
                    value={column}
                    className={`${controlStyles} rounded`}
                    checked={selected.has(column)}
                    disabled={locked}
                    onChange={(event) => toggle(column, event.target.checked)}
                  />
                  {COLUMN_LABELS[column]}
                  {locked && (
                    <span className="whitespace-nowrap text-xs text-gray-500">
                      (goes with amount)
                    </span>
                  )}
                </label>
              )
            })}
          </div>
        </fieldset>

        <fieldset className="mt-6">
          <legend className={legendStyles}>Scope</legend>
          <div className="mt-3 flex flex-col gap-y-2">
            {(["filter", "all"] as const).map((option) => (
              <label key={option} className={optionStyles}>
                <input
                  type="radio"
                  name="scope"
                  value={option}
                  className={`${controlStyles} rounded-full`}
                  checked={scope === option}
                  onChange={() => setScope(option)}
                />
                {SCOPE_LABELS[option]}
                <span className="tabular-nums text-gray-500">
                  {countLabel(counts[option])}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <p
          className="mt-6 text-sm text-gray-700 dark:text-gray-300"
          role="status"
        >
          {columns.length === 0
            ? "Select at least one column to download."
            : rowCount === 0
              ? "No payments match, so the file will hold a header row only."
              : `${countLabel(rowCount)} will be exported with ${columns.length} ${columns.length === 1 ? "column" : "columns"}.`}
        </p>

        <DialogFooter className="mt-6">
          <DialogClose asChild>
            <Button variant="secondary">Cancel</Button>
          </DialogClose>
          {columns.length === 0 ? (
            <Button disabled>Download</Button>
          ) : (
            <Button asChild>
              <a href={href} onClick={() => setOpen(false)}>
                Download
              </a>
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
