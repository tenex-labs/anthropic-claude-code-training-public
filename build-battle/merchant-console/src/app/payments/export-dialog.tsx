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

export type ExportScope = "filtered" | "all"

export interface ExportColumnOption {
  /** The column name the server accepts. */
  id: string
  /** What ops sees next to the checkbox. */
  label: string
  /** Checked when the dialog opens. */
  checked: boolean
}

/**
 * Options for the payments CSV export: which columns, and whether to honor
 * the current filters. The server validates everything again; this dialog
 * only shapes the request and shows what will come back.
 *
 * Everything it displays (counts, filenames, column list) comes from the
 * server page, so it stays in step with the filters without fetching.
 */
export function ExportDialog({
  columns,
  query,
  counts,
  filenames,
}: {
  columns: ExportColumnOption[]
  /** The active filter query string, without the page number. */
  query: string
  counts: Record<ExportScope, number>
  filenames: Record<ExportScope, string>
}) {
  const [selected, setSelected] = useState<string[]>(() =>
    columns.filter((column) => column.checked).map((column) => column.id),
  )
  const [scope, setScope] = useState<ExportScope>("filtered")

  const toggle = (id: string, on: boolean) =>
    setSelected((current) =>
      on
        ? columns.map((c) => c.id).filter((c) => c === id || current.includes(c))
        : current.filter((c) => c !== id),
    )

  const params = new URLSearchParams(query)
  params.set("scope", scope)
  params.set("columns", selected.join(","))
  const href = `/api/payments/export?${params.toString()}`
  const nothingSelected = selected.length === 0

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
      <DrawerContent aria-describedby="export-description">
        <DrawerHeader>
          <DrawerTitle>Export payments</DrawerTitle>
          <DrawerDescription id="export-description" className="text-sm">
            Choose what goes in the file. Card last four is off unless you turn
            it on.
          </DrawerDescription>
        </DrawerHeader>

        <DrawerBody className="space-y-6">
          <fieldset>
            <legend className="text-sm font-medium text-gray-900 dark:text-gray-50">
              Rows
            </legend>
            <div className="mt-2 space-y-2">
              {(["filtered", "all"] as const).map((option) => (
                <label
                  key={option}
                  className="flex cursor-pointer items-center gap-3 text-sm text-gray-700 dark:text-gray-300"
                >
                  <input
                    type="radio"
                    name="scope"
                    value={option}
                    checked={scope === option}
                    onChange={() => setScope(option)}
                    className="size-4 accent-blue-500"
                  />
                  <span className="flex-1">
                    {option === "filtered" ? "Current filter" : "All payments"}
                  </span>
                  <span className="tabular-nums text-gray-500">
                    {counts[option].toLocaleString()} rows
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-sm font-medium text-gray-900 dark:text-gray-50">
              Columns
            </legend>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {columns.map((column) => (
                <label
                  key={column.id}
                  className="flex cursor-pointer items-center gap-3 text-sm text-gray-700 dark:text-gray-300"
                >
                  <input
                    type="checkbox"
                    name="columns"
                    value={column.id}
                    checked={selected.includes(column.id)}
                    onChange={(event) => toggle(column.id, event.target.checked)}
                    className="size-4 accent-blue-500"
                  />
                  {column.label}
                </label>
              ))}
            </div>
            {nothingSelected && (
              <p className="mt-2 text-sm text-red-600 dark:text-red-500">
                Pick at least one column to download.
              </p>
            )}
          </fieldset>

          <p className="text-sm text-gray-500">
            File: <span className="font-mono">{filenames[scope]}</span>
          </p>
        </DrawerBody>

        <DrawerFooter>
          <DrawerClose asChild>
            <Button variant="secondary" className="w-full sm:w-fit">
              Cancel
            </Button>
          </DrawerClose>
          {nothingSelected ? (
            <Button className="w-full gap-2 sm:w-fit" disabled>
              <Download className="size-4" aria-hidden="true" />
              Download
            </Button>
          ) : (
            <Button className="w-full gap-2 sm:w-fit" asChild>
              <a href={href}>
                <Download className="size-4" aria-hidden="true" />
                Download {counts[scope].toLocaleString()} rows
              </a>
            </Button>
          )}
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}
