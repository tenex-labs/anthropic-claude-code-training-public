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

type Scope = "filter" | "all"

const COLUMN_LABELS: Record<string, string> = {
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

/**
 * Options for the payments CSV export: which columns, and whether to export
 * the current filter or every payment.
 *
 * The column list and defaults are passed in from the server page rather
 * than imported, so this client bundle never pulls in the CSV module. The
 * server validates the request again; the checks here are for the person,
 * not the enforcement.
 */
export function ExportDialog({
  filterQuery,
  columns,
  defaultColumns,
  counts,
}: {
  /** The active filters as a query string, without paging. */
  filterQuery: string
  columns: readonly string[]
  defaultColumns: readonly string[]
  counts: { filter: number; all: number }
}) {
  const [selected, setSelected] = useState<string[]>([...defaultColumns])
  const [scope, setScope] = useState<Scope>("filter")

  const toggle = (column: string, checked: boolean) => {
    // Keep the table's column order whatever order boxes were ticked in.
    setSelected((current) =>
      columns.filter((c) => (c === column ? checked : current.includes(c))),
    )
  }

  const canDownload = selected.length > 0
  const href = (() => {
    const params = new URLSearchParams(scope === "filter" ? filterQuery : "")
    params.set("scope", scope)
    params.set("columns", selected.join(","))
    return `/api/payments/export?${params.toString()}`
  })()

  const rowCount = scope === "filter" ? counts.filter : counts.all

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
      <DrawerContent className="sm:max-w-md">
        <DrawerHeader>
          <DrawerTitle>Export payments</DrawerTitle>
          <DrawerDescription>
            Choose what goes into the CSV file.
          </DrawerDescription>
        </DrawerHeader>

        <DrawerBody className="flex flex-col gap-6">
          <fieldset>
            <legend className="text-sm font-medium text-gray-900 dark:text-gray-50">
              Payments to include
            </legend>
            <div className="mt-2 flex flex-col gap-2">
              {(
                [
                  ["filter", "Current filter", counts.filter],
                  ["all", "All payments", counts.all],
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
                  <span>{label}</span>
                  <span className="text-gray-500 tabular-nums">
                    {count.toLocaleString()} payments
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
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
            <p className="mt-2 text-xs text-gray-500">
              Card last four is off by default. Leave it off for files going to a merchant.
            </p>
          </fieldset>
        </DrawerBody>

        <DrawerFooter className="items-center gap-2">
          <p
            className="mr-auto text-sm text-gray-500"
            role="status"
            aria-live="polite"
          >
            {canDownload
              ? `${rowCount.toLocaleString()} rows · ${selected.length} columns`
              : "Choose at least one column to download."}
          </p>
          <DrawerClose asChild>
            <Button variant="secondary" className="py-1.5">
              Cancel
            </Button>
          </DrawerClose>
          {canDownload ? (
            <Button className="gap-2 py-1.5" asChild>
              <a href={href}>
                <Download className="-ml-0.5 size-4 shrink-0" aria-hidden="true" />
                Download CSV
              </a>
            </Button>
          ) : (
            <Button className="gap-2 py-1.5" disabled>
              <Download className="-ml-0.5 size-4 shrink-0" aria-hidden="true" />
              Download CSV
            </Button>
          )}
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}
