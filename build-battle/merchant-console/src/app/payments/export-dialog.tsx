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
import { cx, focusRing } from "@/lib/utils"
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

const SCOPES: { value: ExportScope; label: string }[] = [
  { value: "filtered", label: "Current filter" },
  { value: "all", label: "All payments" },
]

const optionStyles =
  "flex items-center gap-2 text-sm text-gray-900 dark:text-gray-50"
const inputStyles = cx("size-4 accent-blue-500", focusRing)

type ExportDialogProps = {
  /** Query string of the filters the page applied, so the file matches the table. */
  filterQuery: string
  counts: Record<ExportScope, number>
}

export function ExportDialog(props: ExportDialogProps) {
  const [open, setOpen] = useState(false)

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
        {/* Unmounts on close, so last four is off again every time this opens. */}
        <ExportOptions {...props} onDownload={() => setOpen(false)} />
      </DrawerContent>
    </Drawer>
  )
}

function ExportOptions({
  filterQuery,
  counts,
  onDownload,
}: ExportDialogProps & { onDownload: () => void }) {
  const [selected, setSelected] = useState(DEFAULT_EXPORT_COLUMNS)
  const [scope, setScope] = useState<ExportScope>("filtered")

  const count = counts[scope]
  const canDownload = selected.length > 0 && count > 0

  const toggle = (column: ExportColumn) =>
    setSelected((current) =>
      EXPORT_COLUMNS.filter((c) =>
        c === column ? !current.includes(c) : current.includes(c),
      ),
    )

  const params = new URLSearchParams(scope === "filtered" ? filterQuery : "")
  params.set("scope", scope)
  params.set("columns", selected.join(","))

  let summary = `${count.toLocaleString("en-US")} ${count === 1 ? "payment" : "payments"} will be exported.`
  if (count === 0) summary = "No payments match the current filter."
  if (selected.length === 0) summary = "Choose at least one column to download."

  return (
    <>
      <DrawerHeader>
        <DrawerTitle>Export payments</DrawerTitle>
        <DrawerDescription className="text-sm">
          Choose what goes in the CSV file.
        </DrawerDescription>
      </DrawerHeader>
      <DrawerBody className="space-y-6">
        <fieldset>
          <legend className="text-sm font-medium text-gray-900 dark:text-gray-50">
            Payments
          </legend>
          <div className="mt-3 space-y-3">
            {SCOPES.map(({ value, label }) => (
              <label key={value} className={optionStyles}>
                <input
                  type="radio"
                  name="scope"
                  value={value}
                  checked={scope === value}
                  onChange={() => setScope(value)}
                  className={inputStyles}
                />
                {label}
                <span className="tabular-nums text-gray-500">
                  ({counts[value].toLocaleString("en-US")})
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-sm font-medium text-gray-900 dark:text-gray-50">
            Columns
          </legend>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {EXPORT_COLUMNS.map((column) => (
              <label key={column} className={optionStyles}>
                <input
                  type="checkbox"
                  name="columns"
                  value={column}
                  checked={selected.includes(column)}
                  onChange={() => toggle(column)}
                  className={inputStyles}
                />
                {COLUMN_LABELS[column]}
              </label>
            ))}
          </div>
        </fieldset>
      </DrawerBody>
      <p
        role="status"
        className="pb-4 text-sm text-gray-600 dark:text-gray-400"
      >
        {summary}
      </p>
      <DrawerFooter className="gap-2 sm:gap-0">
        <DrawerClose asChild>
          <Button variant="secondary">Cancel</Button>
        </DrawerClose>
        {canDownload ? (
          <Button asChild>
            <a href={`/api/payments/export?${params}`} onClick={onDownload}>
              Download
            </a>
          </Button>
        ) : (
          <Button disabled>Download</Button>
        )}
      </DrawerFooter>
    </>
  )
}
