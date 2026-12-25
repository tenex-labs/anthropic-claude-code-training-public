import { PAGE_SIZE } from "@/data/queries"
import { store } from "@/data/store"
import { NextRequest } from "next/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { GET } from "./route"

const get = (query = "") =>
  GET(new NextRequest(`http://localhost/api/payments/export${query}`))

const lines = async (response: Response) => (await response.text()).split("\n")

const disputedIds = store.payments
  .filter((payment) => payment.status === "disputed")
  .map((payment) => payment.id)

describe("GET /api/payments/export", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-08-13T09:00:00.000Z"))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("exports every row matching the filter, not just one page", async () => {
    const response = get("?status=disputed&page=2&columns=id")
    const [header, ...ids] = await lines(response)

    expect(response.status).toBe(200)
    expect(header).toBe("id")
    expect(disputedIds.length).toBeGreaterThan(PAGE_SIZE)
    expect(ids.sort()).toEqual([...disputedIds].sort())
  })

  it("ignores the filters when the scope is all", async () => {
    const response = get("?status=disputed&scope=all&columns=id")
    const [, ...ids] = await lines(response)

    expect(ids).toHaveLength(store.payments.length)
    expect(response.headers.get("content-disposition")).toBe(
      'attachment; filename="payments-all-2026-08-13.csv"',
    )
  })

  it("names the file after the status and date", () => {
    const response = get("?status=disputed")
    expect(response.headers.get("content-type")).toContain("text/csv")
    expect(response.headers.get("content-disposition")).toBe(
      'attachment; filename="payments-disputed-2026-08-13.csv"',
    )
  })

  it("leaves card last four out unless it is requested", async () => {
    const [byDefault] = await lines(get("?status=disputed"))
    expect(byDefault.split(",")).not.toContain("last4")

    const [requested] = await lines(get("?status=disputed&columns=last4,id"))
    expect(requested).toBe("last4,id")
  })

  it.each([
    ["an empty column selection", "?columns="],
    ["an unknown column", "?columns=id,cardNumber"],
    ["an unknown scope", "?scope=page"],
  ])("rejects %s with a message and no file", async (_case, query) => {
    const response = get(query)
    expect(response.status).toBe(400)
    expect(response.headers.get("content-disposition")).toBeNull()
    expect(await response.json()).toEqual({ error: expect.any(String) })
  })
})
