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
import { Input } from "@/components/Input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/Select"
import { Card, Currency } from "@/data/types"
import { CARD_CATEGORIES, CARD_CURRENCIES, groupCardNumber, NICKNAME_MAX_LENGTH } from "@/lib/cards"
import { formatMoney, parseAmountToMinorUnits } from "@/lib/money"
import { useRouter } from "next/navigation"
import { useState } from "react"

type Field = "nickname" | "merchantId" | "spendLimit" | "currency" | "category"
const EMPTY: Record<Field, string> = { nickname: "", merchantId: "", spendLimit: "", currency: "", category: "" }

/**
 * Issue a card. The server validates and generates the number; the full
 * number is shown once and dropped from state when the dialog closes.
 */
export function IssueCardDialog({ merchants }: { merchants: { id: string; name: string; currency: Currency }[] }) {
  const router = useRouter()
  const [form, setForm] = useState(EMPTY)
  const [error, setError] = useState<{ message: string; field?: Field } | null>(null)
  const [pending, setPending] = useState(false)
  const [issued, setIssued] = useState<{ card: Card; number: string } | null>(null)
  // One key per opening, so a double submit issues one card.
  const [key, setKey] = useState("")

  const onOpenChange = (open: boolean) => {
    if (open) {
      setForm(EMPTY)
      setError(null)
      setKey(crypto.randomUUID())
    } else if (issued) {
      setIssued(null)
      router.refresh()
    }
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (pending) return
    // Major units in the form, minor units on the wire: converted here, once.
    const spendLimit = parseAmountToMinorUnits(form.spendLimit)
    if (spendLimit === null) {
      return setError({ field: "spendLimit", message: "Enter an amount, like 250 or 250.00." })
    }
    setPending(true)
    setError(null)
    try {
      const response = await fetch("/api/cards", {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": key },
        body: JSON.stringify({ ...form, spendLimit }),
      })
      const body = await response.json().catch(() => null)
      if (response.ok) setIssued(body)
      else setError(body?.error ?? { message: "The card could not be issued. Try again." })
    } catch {
      setError({ message: "Could not reach the server. Try again." })
    } finally {
      setPending(false)
    }
  }

  const field = (name: Field) => {
    const invalid = error?.field === name
    return {
      id: `card-${name}`,
      hasError: invalid,
      "aria-invalid": invalid,
      "aria-describedby": invalid ? "card-error" : undefined,
    }
  }
  const pick = (name: Field, options: [string, string][], onPick?: (v: string) => void) => (
    <Select value={form[name]} onValueChange={(v) => (onPick ? onPick(v) : setForm({ ...form, [name]: v }))}>
      <SelectTrigger {...field(name)}>
        <SelectValue placeholder="Choose…" />
      </SelectTrigger>
      <SelectContent>
        {options.map(([value, label]) => (
          <SelectItem key={value} value={value}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )

  return (
    <Drawer onOpenChange={onOpenChange}>
      <DrawerTrigger asChild>
        <Button className="w-full sm:w-fit">Issue card</Button>
      </DrawerTrigger>
      <DrawerContent className="sm:max-w-md">
        {issued ? (
          <>
            <DrawerHeader>
              <DrawerTitle>Card issued</DrawerTitle>
              <DrawerDescription>
                {issued.card.nickname} · {formatMoney(issued.card.spendLimit, issued.card.currency)} limit
              </DrawerDescription>
            </DrawerHeader>
            <DrawerBody className="flex flex-col gap-4">
              <p role="status" className="text-sm text-gray-700 dark:text-gray-300">
                This is the only time the full number is shown. Copy it now; afterwards only the last four digits
                are visible.
              </p>
              <p className="rounded-md bg-gray-50 p-4 text-center font-mono text-xl tracking-wider dark:bg-gray-900">
                {groupCardNumber(issued.number)}
              </p>
            </DrawerBody>
            <DrawerFooter className="mt-6">
              <DrawerClose asChild>
                <Button>Done</Button>
              </DrawerClose>
            </DrawerFooter>
          </>
        ) : (
          <form onSubmit={submit} noValidate className="flex h-full flex-col">
            <DrawerHeader>
              <DrawerTitle>Issue a virtual card</DrawerTitle>
              <DrawerDescription>Single-merchant, virtual, and limited from the moment it exists.</DrawerDescription>
            </DrawerHeader>
            <DrawerBody className="flex flex-col gap-4">
              <Label name="nickname" text="Nickname">
                <Input
                  {...field("nickname")}
                  maxLength={NICKNAME_MAX_LENGTH}
                  value={form.nickname}
                  onChange={(e) => setForm({ ...form, nickname: e.target.value })}
                  autoFocus
                />
              </Label>
              <Label name="merchantId" text="Merchant">
                {pick(
                  "merchantId",
                  merchants.map((m) => [m.id, m.name]),
                  // A card is in its merchant's settlement currency; preselect it.
                  (id) => setForm({ ...form, merchantId: id, currency: merchants.find((m) => m.id === id)!.currency }),
                )}
              </Label>
              <div className="grid grid-cols-[1fr_7rem] gap-4">
                <Label name="spendLimit" text="Spend limit">
                  <Input
                    {...field("spendLimit")}
                    inputMode="decimal"
                    placeholder="250.00"
                    value={form.spendLimit}
                    onChange={(e) => setForm({ ...form, spendLimit: e.target.value })}
                  />
                </Label>
                <Label name="currency" text="Currency">
                  {pick("currency", CARD_CURRENCIES.map((c) => [c, c]))}
                </Label>
              </div>
              <Label name="category" text="Spending category">
                {pick("category", Object.entries(CARD_CATEGORIES))}
              </Label>
              {error && (
                <p id="card-error" role="alert" className="text-sm text-red-600 dark:text-red-400">
                  {error.message}
                </p>
              )}
            </DrawerBody>
            <DrawerFooter className="mt-6">
              <DrawerClose asChild>
                <Button variant="secondary" type="button">
                  Cancel
                </Button>
              </DrawerClose>
              <Button type="submit" isLoading={pending} loadingText="Issuing…">
                Issue card
              </Button>
            </DrawerFooter>
          </form>
        )}
      </DrawerContent>
    </Drawer>
  )
}

function Label({ name, text, children }: { name: Field; text: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`card-${name}`} className="text-sm font-medium text-gray-900 dark:text-gray-50">
        {text}
      </label>
      {children}
    </div>
  )
}
