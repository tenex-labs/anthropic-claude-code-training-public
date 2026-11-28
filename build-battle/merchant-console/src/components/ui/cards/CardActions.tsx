"use client"

import { Button } from "@/components/Button"
import { Card, CardAction } from "@/data/types"
import { useRouter } from "next/navigation"
import { useState } from "react"

/**
 * Freeze, unfreeze, or cancel without a page reload. The server enforces the
 * state machine; cancelling needs a second click because it is final.
 */
export function CardActions({ card, showCancel = false }: { card: Card; showCancel?: boolean }) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState("")
  if (card.status === "cancelled") return null

  const run = async (action: CardAction) => {
    setPending(true)
    setError("")
    try {
      const response = await fetch(`/api/cards/${card.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action }),
      })
      if (!response.ok) {
        setError((await response.json().catch(() => null))?.error?.message ?? "That did not work. Try again.")
      } else {
        setConfirming(false)
        router.refresh()
      }
    } catch {
      setError("Could not reach the server. Try again.")
    } finally {
      setPending(false)
    }
  }

  const toggle = card.status === "frozen" ? "unfreeze" : "freeze"
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {confirming ? (
        <>
          <span className="text-sm">Cancel for good? This cannot be undone.</span>
          <Button variant="destructive" isLoading={pending} onClick={() => run("cancel")}>
            Yes, cancel card
          </Button>
          <Button variant="secondary" disabled={pending} onClick={() => setConfirming(false)}>
            Keep card
          </Button>
        </>
      ) : (
        <>
          <Button variant="secondary" isLoading={pending} aria-label={`${toggle} ${card.nickname}`} onClick={() => run(toggle)}>
            {toggle === "freeze" ? "Freeze" : "Unfreeze"}
          </Button>
          {showCancel && (
            <Button variant="secondary" disabled={pending} onClick={() => setConfirming(true)}>
              Cancel card
            </Button>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="w-full text-right text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  )
}
