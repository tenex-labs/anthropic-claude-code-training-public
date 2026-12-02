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
import { useId, useState } from "react"

const COLUMN_LABELS: Record<ExportColumn, string> = {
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

const plural = (count: number) =>
  `${count.toLocaleString()} ${count === 1 ? "payment" : "payments"}`

/**
 * Export options for the payments table (NWP-101). The server validates
 * everything chosen here again; this dialog only builds the request.
 */
export function ExportDialog({
  query,
  currentCount,
  allCount,
}: {
  /** The page's current filter query string. */
  query: string
  currentCount: number
  allCount: number
}) {
  const [columns, setColumns] = useState<ExportColumn[]>([...DEFAULT_EXPORT_COLUMNS])
  const [scope, setScope] = useState<ExportScope>("filtered")
  const hintId = useId()

  const toggle = (column: ExportColumn, checked: boolean) =>
    setColumns((current) => {
      const next = checked ? [...current, column] : current.filter((c) => c !== column)
      // Keep the table's column order rather than the order they were clicked.
      return EXPORT_COLUMNS.filter((c) => next.includes(c))
    })

  const count = scope === "all" ? allCount : currentCount
  const nothingSelected = columns.length === 0

  const params = new URLSearchParams(query)
  params.delete("page")
  params.set("scope", scope)
  params.set("columns", columns.join(","))
  const href = `/api/payments/export?${params.toString()}`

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
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Export payments</DrawerTitle>
          <DrawerDescription>
            Choose what goes into the CSV. Card last four is off by default because these
            files often go to merchants.
          </DrawerDescription>
        </DrawerHeader>

        <DrawerBody className="flex flex-col gap-6">
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium text-gray-900 dark:text-gray-50">
              Payments
            </legend>
            {(
              [
                ["filtered", `Current filter (${plural(currentCount)})`],
                ["all", `All payments (${plural(allCount)})`],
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
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium text-gray-900 dark:text-gray-50">
              Columns
            </legend>
            {EXPORT_COLUMNS.map((column) => (
              <label
                key={column}
                className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300"
              >
                <input
                  type="checkbox"
                  name="export-columns"
                  value={column}
                  checked={columns.includes(column)}
                  onChange={(event) => toggle(column, event.target.checked)}
                  className="size-4 rounded accent-blue-500"
                />
                {COLUMN_LABELS[column]}
              </label>
            ))}
          </fieldset>
        </DrawerBody>

        <DrawerFooter className="items-center gap-2">
          <p
            id={hintId}
            aria-live="polite"
            className="mr-auto text-sm text-gray-500 max-sm:mt-2"
          >
            {nothingSelected
              ? "Choose at least one column."
              : `${plural(count)} · ${columns.length} ${columns.length === 1 ? "column" : "columns"}`}
          </p>
          <DrawerClose asChild>
            <Button variant="secondary" className="w-full sm:w-fit">
              Cancel
            </Button>
          </DrawerClose>
          {nothingSelected ? (
            <Button
              variant="primary"
              className="w-full sm:w-fit"
              disabled
              aria-describedby={hintId}
            >
              Download CSV
            </Button>
          ) : (
            <Button variant="primary" className="w-full sm:w-fit" asChild>
              <a href={href} aria-describedby={hintId}>
                Download CSV
              </a>
            </Button>
          )}
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}
