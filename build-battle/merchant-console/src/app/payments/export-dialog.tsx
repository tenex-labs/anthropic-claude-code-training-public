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
import { Download } from "lucide-react"
import { useState } from "react"

const COLUMN_LABELS: Record<string, string> = {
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

type Scope = "filtered" | "all"

/**
 * Options for the payments export. This only builds the request: the server
 * validates the columns and scope again and produces the file, so the export
 * is never limited to the page of rows on screen.
 */
export function ExportDialog({
  columns,
  defaultColumns,
  filterQuery,
  filteredCount,
  allCount,
}: {
  /** Every exportable column, in file order. */
  columns: readonly string[]
  /** The ones ticked when the dialog opens. */
  defaultColumns: readonly string[]
  /** The active filters as a query string, without paging. */
  filterQuery: string
  filteredCount: number
  allCount: number
}) {
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<string[]>([...defaultColumns])
  const [scope, setScope] = useState<Scope>("filtered")

  const toggle = (column: string, checked: boolean) =>
    setSelected((current) =>
      checked ? [...current, column] : current.filter((c) => c !== column),
    )

  // Keep file order stable regardless of the order boxes were ticked in.
  const ordered = columns.filter((column) => selected.includes(column))
  const rowCount = scope === "all" ? allCount : filteredCount

  const query = new URLSearchParams(scope === "filtered" ? filterQuery : "")
  query.set("scope", scope)
  query.set("columns", ordered.join(","))
  const href = `/api/payments/export?${query.toString()}`

  const nothingSelected = ordered.length === 0

  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <DrawerTrigger asChild>
        <Button variant="secondary" className="w-full gap-2 py-1.5 sm:w-fit">
          <Download
            className="-ml-0.5 size-4 shrink-0 text-gray-400 dark:text-gray-600"
            aria-hidden="true"
          />
          Export
        </Button>
      </DrawerTrigger>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Export payments</DrawerTitle>
          <DrawerDescription className="text-sm">
            Choose what goes into the CSV file.
          </DrawerDescription>
        </DrawerHeader>
        <DrawerBody className="space-y-6 text-sm">
          <fieldset>
            <legend className="font-medium text-gray-900 dark:text-gray-50">
              Scope
            </legend>
            <div className="mt-2 space-y-2">
              <label className="flex items-center gap-2 text-gray-700 dark:text-gray-300">
                <input
                  type="radio"
                  name="export-scope"
                  value="filtered"
                  checked={scope === "filtered"}
                  onChange={() => setScope("filtered")}
                  className="size-4 accent-blue-600"
                />
                Current filter
                <span className="tabular-nums text-gray-500">
                  ({filteredCount.toLocaleString()})
                </span>
              </label>
              <label className="flex items-center gap-2 text-gray-700 dark:text-gray-300">
                <input
                  type="radio"
                  name="export-scope"
                  value="all"
                  checked={scope === "all"}
                  onChange={() => setScope("all")}
                  className="size-4 accent-blue-600"
                />
                All payments
                <span className="tabular-nums text-gray-500">
                  ({allCount.toLocaleString()})
                </span>
              </label>
            </div>
          </fieldset>

          <fieldset>
            <legend className="font-medium text-gray-900 dark:text-gray-50">
              Columns
            </legend>
            <div className="mt-2 space-y-2">
              {columns.map((column) => (
                <label
                  key={column}
                  className="flex items-center gap-2 text-gray-700 dark:text-gray-300"
                >
                  <input
                    type="checkbox"
                    checked={selected.includes(column)}
                    onChange={(event) => toggle(column, event.target.checked)}
                    className="size-4 accent-blue-600"
                  />
                  {COLUMN_LABELS[column] ?? column}
                </label>
              ))}
            </div>
          </fieldset>

          <p aria-live="polite" className="text-gray-500">
            {nothingSelected
              ? "Select at least one column to download."
              : rowCount === 0
                ? "No payments match, so the file will contain only the header row."
                : `${rowCount.toLocaleString()} ${rowCount === 1 ? "payment" : "payments"} will be exported.`}
          </p>
        </DrawerBody>
        <DrawerFooter className="gap-2 sm:gap-0">
          <DrawerClose asChild>
            <Button variant="secondary" className="py-1.5">
              Cancel
            </Button>
          </DrawerClose>
          <Button
            className="py-1.5"
            disabled={nothingSelected}
            asChild={!nothingSelected}
          >
            {nothingSelected ? (
              <span>Download</span>
            ) : (
              <a href={href} onClick={() => setOpen(false)}>
                Download
              </a>
            )}
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}
