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

type Scope = "filter" | "all"

interface ExportOptionsProps {
  columns: readonly ExportColumn[]
  defaultColumns: readonly ExportColumn[]
  /** Query string of the filters the table is showing. */
  filterQuery: string
  counts: Record<Scope, number>
}

export function PaymentsExportDrawer(props: ExportOptionsProps) {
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
        <ExportOptions {...props} />
      </DrawerContent>
    </Drawer>
  )
}

/** Unmounts with the drawer, so last four never stays ticked for next time. */
function ExportOptions({
  columns,
  defaultColumns,
  filterQuery,
  counts,
}: ExportOptionsProps) {
  const [selected, setSelected] = useState(defaultColumns)
  const [scope, setScope] = useState<Scope>("filter")

  const toggle = (column: ExportColumn) =>
    setSelected((current) =>
      columns.filter((c) => (c === column) !== current.includes(c)),
    )

  const params = new URLSearchParams(filterQuery)
  params.set("scope", scope)
  params.set("columns", selected.join(","))

  const count = counts[scope]
  const problem =
    selected.length === 0
      ? "Choose at least one column to download."
      : count === 0
        ? "No payments match the current filter."
        : null

  const scopes: { value: Scope; label: string }[] = [
    { value: "filter", label: "Current filter" },
    { value: "all", label: "All payments" },
  ]

  return (
    <>
      <DrawerHeader>
        <DrawerTitle>Export payments</DrawerTitle>
        <DrawerDescription className="text-sm">
          Choose what goes into the CSV file.
        </DrawerDescription>
      </DrawerHeader>

      <DrawerBody className="space-y-6 text-sm text-gray-900 dark:text-gray-50">
        <fieldset>
          <legend className="font-medium">Payments</legend>
          <div className="mt-2 space-y-2">
            {scopes.map(({ value, label }) => (
              <label key={value} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="scope"
                  value={value}
                  checked={scope === value}
                  onChange={() => setScope(value)}
                  className={cx("size-4 accent-blue-500", focusRing)}
                />
                {label}
                <span className="text-gray-500">
                  ({counts[value].toLocaleString("en-US")})
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="font-medium">Columns</legend>
          <div className="mt-2 space-y-2">
            {columns.map((column) => (
              <label key={column} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={selected.includes(column)}
                  onChange={() => toggle(column)}
                  className={cx("size-4 accent-blue-500", focusRing)}
                />
                {LABELS[column]}
              </label>
            ))}
          </div>
        </fieldset>
      </DrawerBody>

      <p role="status" className="pb-4 text-sm text-gray-500">
        {problem ??
          `${count.toLocaleString("en-US")} ${count === 1 ? "row" : "rows"} will be exported.`}
      </p>

      <DrawerFooter>
        <DrawerClose asChild>
          <Button variant="secondary" className="mt-2 sm:mt-0">
            Cancel
          </Button>
        </DrawerClose>
        {problem ? (
          <Button disabled>Download</Button>
        ) : (
          <Button asChild>
            <a href={`/api/payments/export?${params.toString()}`}>Download</a>
          </Button>
        )}
      </DrawerFooter>
    </>
  )
}
