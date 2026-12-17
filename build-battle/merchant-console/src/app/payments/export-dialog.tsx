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
  exportFilename,
  exportLabel,
} from "@/lib/csv"
import { Download } from "lucide-react"
import { useEffect, useState } from "react"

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

/**
 * Export options for the payments table. The server validates everything
 * this sends; the checks here only keep the button honest.
 */
export function ExportDialog({
  query,
  status,
}: {
  /** The page's current filter query string, without page. */
  query: string
  status: string
}) {
  const [open, setOpen] = useState(false)
  const [columns, setColumns] = useState<ExportColumn[]>([
    ...DEFAULT_EXPORT_COLUMNS,
  ])
  const [scope, setScope] = useState<ExportScope>("filtered")
  const [counts, setCounts] = useState<Record<ExportScope, number | null>>({
    filtered: null,
    all: null,
  })
  const [countError, setCountError] = useState(false)

  // Row counts come from the same endpoint and query builder as the table.
  useEffect(() => {
    if (!open) return
    let cancelled = false
    setCountError(false)
    Promise.all([
      fetch(`/api/payments?${query}`).then((r) => r.json()),
      fetch(`/api/payments`).then((r) => r.json()),
    ])
      .then(([filtered, all]) => {
        if (!cancelled) setCounts({ filtered: filtered.total, all: all.total })
      })
      .catch(() => {
        if (!cancelled) setCountError(true)
      })
    return () => {
      cancelled = true
    }
  }, [open, query])

  const toggle = (column: ExportColumn) =>
    setColumns((current) =>
      current.includes(column)
        ? current.filter((c) => c !== column)
        : // Keep the canonical column order regardless of click order.
          EXPORT_COLUMNS.filter((c) => c === column || current.includes(c)),
    )

  const params = new URLSearchParams(query)
  params.set("columns", columns.join(","))
  params.set("scope", scope)
  const href = `/api/payments/export?${params.toString()}`
  const filename = exportFilename(new Date(), exportLabel(scope, status))
  const count = counts[scope]
  const noColumns = columns.length === 0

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
            Choose what goes into the CSV before downloading it.
          </DrawerDescription>
        </DrawerHeader>
        <DrawerBody className="flex flex-col gap-6">
          <fieldset>
            <legend className="text-sm font-medium text-gray-900 dark:text-gray-50">
              Scope
            </legend>
            <div className="mt-2 flex flex-col gap-2">
              {(
                [
                  ["filtered", "Current filter"],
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
                  />
                  {label}
                  <span className="text-gray-500">
                    {counts[value] === null
                      ? ""
                      : `(${counts[value]!.toLocaleString("en-US")} rows)`}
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
              {EXPORT_COLUMNS.map((column) => (
                <label
                  key={column}
                  className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300"
                >
                  <input
                    type="checkbox"
                    checked={columns.includes(column)}
                    onChange={() => toggle(column)}
                  />
                  {COLUMN_LABELS[column]}
                </label>
              ))}
            </div>
          </fieldset>

          <div
            className="text-sm text-gray-600 dark:text-gray-400"
            aria-live="polite"
          >
            {countError ? (
              <p>Couldn&apos;t load the row count. The export still works.</p>
            ) : (
              <p>
                {count === null
                  ? "Counting rows…"
                  : `${count.toLocaleString("en-US")} rows will be exported.`}
              </p>
            )}
            <p className="mt-1 font-mono text-xs">{filename}</p>
            {noColumns && (
              <p className="mt-2 text-red-600 dark:text-red-500">
                Choose at least one column to download.
              </p>
            )}
          </div>
        </DrawerBody>
        <DrawerFooter className="mt-6">
          <DrawerClose asChild>
            <Button variant="secondary">Cancel</Button>
          </DrawerClose>
          {noColumns ? (
            <Button disabled>Download</Button>
          ) : (
            <Button asChild>
              <a href={href} download={filename} onClick={() => setOpen(false)}>
                Download
              </a>
            </Button>
          )}
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}
