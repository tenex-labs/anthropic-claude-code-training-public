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
import {
  DEFAULT_EXPORT_COLUMNS,
  EXPORT_COLUMNS,
  ExportColumn,
  ExportScope,
} from "@/lib/csv"
import { Download } from "lucide-react"
import { useEffect, useState } from "react"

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

const SCOPE_OPTIONS: { value: ExportScope; label: string }[] = [
  { value: "filter", label: "Current filter" },
  { value: "all", label: "All payments" },
]

type CountState =
  | { kind: "loading" }
  | { kind: "ready"; total: number }
  | { kind: "error" }

/**
 * Export options for /payments. The server is still the one that decides
 * what goes in the file: this only builds the link to the export route.
 */
export function ExportDialog({ query }: { query: string }) {
  const [open, setOpen] = useState(false)
  const [scope, setScope] = useState<ExportScope>("filter")
  const [selected, setSelected] = useState<ExportColumn[]>([
    ...DEFAULT_EXPORT_COLUMNS,
  ])
  const [count, setCount] = useState<CountState>({ kind: "loading" })

  // The export ignores `page`; drop it so the count and the file match.
  const filterParams = new URLSearchParams(query)
  filterParams.delete("page")
  const filterQuery = filterParams.toString()

  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    setCount({ kind: "loading" })
    const url =
      scope === "all" || !filterQuery
        ? "/api/payments"
        : `/api/payments?${filterQuery}`
    fetch(url, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        return response.json() as Promise<{ total: number }>
      })
      .then((body) => setCount({ kind: "ready", total: body.total }))
      .catch(() => {
        if (!controller.signal.aborted) setCount({ kind: "error" })
      })
    return () => controller.abort()
  }, [open, scope, filterQuery])

  const toggle = (column: ExportColumn) => {
    setSelected((current) =>
      current.includes(column)
        ? current.filter((c) => c !== column)
        : [...current, column],
    )
  }

  // Keep the table's column order, whatever order the boxes were ticked in.
  const columns = EXPORT_COLUMNS.filter((column) => selected.includes(column))

  const exportParams = new URLSearchParams(
    scope === "all" ? undefined : filterParams,
  )
  exportParams.set("scope", scope)
  exportParams.set("columns", columns.join(","))
  const exportHref = `/api/payments/export?${exportParams.toString()}`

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
          <DrawerDescription>
            Choose the columns and which payments go in the CSV.
          </DrawerDescription>
        </DrawerHeader>
        <DrawerBody className="flex flex-col gap-6">
          <fieldset>
            <legend className="text-sm font-medium text-gray-900 dark:text-gray-50">
              Scope
            </legend>
            <div className="mt-2 flex flex-col gap-2">
              {SCOPE_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300"
                >
                  <input
                    type="radio"
                    name="export-scope"
                    value={option.value}
                    checked={scope === option.value}
                    onChange={() => setScope(option.value)}
                    className="size-4 accent-blue-500"
                  />
                  {option.label}
                </label>
              ))}
            </div>
            <p
              className="mt-3 text-sm text-gray-500"
              role="status"
              aria-live="polite"
            >
              {count.kind === "loading" && "Counting payments…"}
              {count.kind === "ready" &&
                `${count.total.toLocaleString()} ${
                  count.total === 1 ? "payment" : "payments"
                } will be exported`}
              {count.kind === "error" && (
                <span className="text-red-600 dark:text-red-500">
                  Could not count the payments. The export still works.
                </span>
              )}
            </p>
          </fieldset>

          <fieldset>
            <legend className="text-sm font-medium text-gray-900 dark:text-gray-50">
              Columns
            </legend>
            <div className="mt-1 flex items-center gap-2">
              <p className="mr-auto text-xs text-gray-500">
                Card last four is off by default.
              </p>
              <div className="flex gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  className="px-2 py-1 text-xs"
                  onClick={() => setSelected([...EXPORT_COLUMNS])}
                >
                  Select all
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="px-2 py-1 text-xs"
                  onClick={() => setSelected([])}
                >
                  Clear
                </Button>
              </div>
            </div>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {EXPORT_COLUMNS.map((column) => (
                <label
                  key={column}
                  className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300"
                >
                  <input
                    type="checkbox"
                    name="export-columns"
                    value={column}
                    checked={selected.includes(column)}
                    onChange={() => toggle(column)}
                    className="size-4 accent-blue-500"
                  />
                  {COLUMN_LABELS[column]}
                </label>
              ))}
            </div>
          </fieldset>
        </DrawerBody>
        <DrawerFooter className="items-center gap-2">
          {columns.length === 0 && (
            <p id="export-no-columns" className="text-sm text-gray-500 sm:mr-auto">
              Select at least one column to download.
            </p>
          )}
          <DrawerClose asChild>
            <Button variant="secondary" className="w-full sm:w-fit">
              Cancel
            </Button>
          </DrawerClose>
          {columns.length === 0 ? (
            <Button
              className="w-full sm:w-fit"
              disabled
              aria-describedby="export-no-columns"
            >
              Download CSV
            </Button>
          ) : (
            <Button className="w-full sm:w-fit" asChild>
              <a href={exportHref} download>
                Download CSV
              </a>
            </Button>
          )}
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}
