import { describe, expect, it } from "vitest"
import { cardById, issueCard, transitionCard } from "./cards"
import { GENERATED_AT } from "./generate"

const input = { merchantId: "mch_01", nickname: "Subs", spendLimit: 50_000, currency: "USD" as const, category: "software" as const }

describe("issueCard", () => {
  it("returns the number once and stores only the last four", () => {
    const result = issueCard(input)
    if (!result.ok) throw new Error("issue failed")
    expect(result.number).toMatch(/^4242\d{12}$/)
    expect(result.card).toMatchObject({ last4: result.number.slice(-4), status: "active", spent: 0 })
    expect(result.card.createdAt >= GENERATED_AT.toISOString()).toBe(true)
    expect(JSON.stringify(cardById(result.card.id))).not.toMatch(/\d{13,}/)
  })

  it("issues one card for a repeated idempotency key, without the number", () => {
    const first = issueCard(input, "twice")
    const second = issueCard(input, "twice")
    expect(second).toEqual({ ok: false, duplicateOf: first.ok && first.card })
  })
})

describe("transitionCard", () => {
  it("records each change and keeps cancelled terminal", () => {
    const issued = issueCard(input)
    if (!issued.ok) throw new Error("issue failed")
    for (const action of ["freeze", "unfreeze", "cancel"] as const) {
      expect(transitionCard(issued.card.id, action).ok).toBe(true)
    }
    expect(transitionCard(issued.card.id, "unfreeze")).toMatchObject({ ok: false, status: 409 })
    expect(transitionCard("card_nope", "freeze")).toMatchObject({ ok: false, status: 404 })
    expect(cardById(issued.card.id)!.events.map((e) => e.type)).toEqual(["issued", "frozen", "unfrozen", "cancelled"])
  })
})
