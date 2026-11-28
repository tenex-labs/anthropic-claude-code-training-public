"use client"

import { Button } from "@/components/Button"
import {
  Drawer,
  DrawerBody,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/Drawer"
import { PaymentFilters } from "@/data/types"
import {
  DEFAULT_EXPORT_COLUMNS,
  EXPORT_COLUMNS,
  ExportColumn,
  ExportScope,
  buildExportHref,
  exportFilename,
} from "@/lib/export-options"
import { Download } from "lucide-react"
import { useState } from "react"

const COLUMN_LABELS: Record<ExportColumn, string> = {
  id: "Payment ID",
  created_at: "Created at (UTC)",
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
 * Options for the payments CSV export: which columns, and whether to export
 * the current filter or every payment. The route re-validates both; the
 * checks here only keep the user from asking for an empty file.
 */
export function ExportDialog({
  query,
  status,
  filteredCount,
  allCount,
  date,
}: {
  /** The page's filter query string, without `page`. */
  query: string
  /** The allowlisted status filter, used for the filename preview. */
  status: PaymentFilters["status"]
  filteredCount: number
  allCount: number
  /** ISO timestamp the server stamps on the filename. */
  date: string
}) {
  const [selected, setSelected] = useState<Set<ExportColumn>>(
    () => new Set(DEFAULT_EXPORT_COLUMNS),
  )
  const [scope, setScope] = useState<ExportScope>("filtered")

  // Keep the canonical column order regardless of click order.
  const columns = EXPORT_COLUMNS.filter((column) => selected.has(column))
  const rowCount = scope === "all" ? allCount : filteredCount
  const filename = exportFilename({ scope, status, date: new Date(date) })

  const href = buildExportHref(query, scope, columns)

  const toggle = (column: ExportColumn, checked: boolean) => {
    setSelected((current) => {
      const next = new Set(current)
      if (checked) next.add(column)
      else next.delete(column)
      return next
    })
  }

  return (
    <Drawer>
      <DrawerTrigger asChild>
        <Button variant="secondary" className="w-full gap-2 py-1.5 sm:w-fit">
          <Download
            className="-ml-0.5 size-4 shrink-0 text-gray-400 dark:text-gray-600"
            aria-hidden="true"
          />
          Export
        </Button>
      </DrawerTrigger>
      {/* Drawer docks right by default; this one is centered as a modal. */}
      <DrawerContent className="inset-2 m-auto h-fit max-h-[calc(100vh-1rem)] data-[state=closed]:animate-hide data-[state=open]:animate-slideDownAndFade sm:inset-2 sm:max-w-md">
        <DrawerHeader>
          <DrawerTitle>Export payments</DrawerTitle>
          <DrawerDescription>
            Choose what goes into the CSV. Card last four is off by default.
          </DrawerDescription>
        </DrawerHeader>

        <DrawerBody className="flex flex-col gap-6">
          <fieldset>
            <legend className="text-sm font-medium text-gray-900 dark:text-gray-50">
              Scope
            </legend>
            <div className="mt-2 flex flex-col gap-2">
              <ScopeOption
                value="filtered"
                current={scope}
                onChange={setScope}
                label="Current filter"
                count={filteredCount}
              />
              <ScopeOption
                value="all"
                current={scope}
                onChange={setScope}
                label="All payments"
                count={allCount}
              />
            </div>
          </fieldset>

          <fieldset>
            {/* The legend stays the fieldset's first child so it names the group. */}
            <legend className="float-left text-sm font-medium text-gray-900 dark:text-gray-50">
              Columns
            </legend>
            <div className="float-right flex gap-3 text-sm">
              <button
                type="button"
                className="text-blue-600 hover:underline dark:text-blue-500"
                onClick={() => setSelected(new Set(EXPORT_COLUMNS))}
              >
                Select all
              </button>
              <button
                type="button"
                className="text-blue-600 hover:underline dark:text-blue-500"
                onClick={() => setSelected(new Set())}
              >
                Clear
              </button>
            </div>
            <div className="clear-both grid grid-cols-1 gap-2 pt-2 sm:grid-cols-2">
              {EXPORT_COLUMNS.map((column) => {
                const id = `export-column-${column}`
                return (
                  <div key={column} className="flex items-center gap-2">
                    <input
                      id={id}
                      type="checkbox"
                      checked={selected.has(column)}
                      onChange={(event) => toggle(column, event.target.checked)}
                      className="size-4 rounded border-gray-300 text-blue-500 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-950"
                    />
                    <label
                      htmlFor={id}
                      className="text-sm text-gray-700 dark:text-gray-300"
                    >
                      {COLUMN_LABELS[column]}
                    </label>
                  </div>
                )
              })}
            </div>
          </fieldset>
        </DrawerBody>

        <DrawerFooter className="flex flex-col gap-3 sm:flex-col sm:space-x-0">
          <p className="text-sm text-gray-500">
            {columns.length === 0 ? (
              <span role="status">Select at least one column.</span>
            ) : (
              <>
                {rowCount.toLocaleString()} {rowCount === 1 ? "row" : "rows"} ·{" "}
                {columns.length} {columns.length === 1 ? "column" : "columns"} ·{" "}
                <span className="font-mono text-gray-700 dark:text-gray-300">
                  {filename}
                </span>
              </>
            )}
          </p>
          <div className="flex justify-end gap-2">
            <DrawerClose asChild>
              <Button variant="secondary">Cancel</Button>
            </DrawerClose>
            {columns.length === 0 ? (
              <Button disabled>Download</Button>
            ) : (
              <Button asChild>
                {/* No `download` attribute: the route's Content-Disposition names the
                    file, and an error response is shown rather than saved as a .csv. */}
                <a href={href}>Download</a>
              </Button>
            )}
          </div>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}

function ScopeOption({
  value,
  current,
  onChange,
  label,
  count,
}: {
  value: ExportScope
  current: ExportScope
  onChange: (scope: ExportScope) => void
  label: string
  count: number
}) {
  const id = `export-scope-${value}`
  return (
    <div className="flex items-center gap-2">
      <input
        id={id}
        type="radio"
        name="export-scope"
        value={value}
        checked={current === value}
        onChange={() => onChange(value)}
        className="size-4 border-gray-300 text-blue-500 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-950"
      />
      <label htmlFor={id} className="text-sm text-gray-700 dark:text-gray-300">
        {label}{" "}
        <span className="text-gray-500">
          ({count.toLocaleString()} {count === 1 ? "row" : "rows"})
        </span>
      </label>
    </div>
  )
}
