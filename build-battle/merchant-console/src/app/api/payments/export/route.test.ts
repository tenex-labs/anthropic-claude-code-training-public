import { NextRequest } from "next/server"
import { describe, expect, it } from "vitest"
import { store } from "@/data/store"
import { GET } from "./route"

const get = (query: string) =>
  GET(new NextRequest(`http://localhost/api/payments/export?${query}`))

const lines = async (query: string) => (await get(query).text()).split("\n")

const filename = (query: string) =>
  get(query).headers.get("content-disposition")

const disputed = store.payments.filter((p) => p.status === "disputed").length

describe("GET /api/payments/export", () => {
  it("exports the whole filtered set, not one page, without last four", async () => {
    const [header, ...rows] = await lines("status=disputed")
    expect(header.split(",")).not.toContain("last4")
    expect(rows).toHaveLength(disputed)
    expect(disputed).toBeGreaterThan(20)
  })

  it("ignores the filters when the scope is all", async () => {
    const [, ...rows] = await lines("status=disputed&scope=all")
    expect(rows).toHaveLength(store.payments.length)
  })

  it("writes the requested columns in order", async () => {
    const [header] = await lines("columns=amount,currency,id")
    expect(header).toBe("amount,currency,id")
  })

  it.each(["columns=", "columns=id,password", "scope=everything"])(
    "rejects %s with a message and no file",
    async (query) => {
      const response = get(query)
      expect(response.status).toBe(400)
      expect(response.headers.get("content-disposition")).toBeNull()
      expect((await response.json()).error).toEqual(expect.any(String))
    },
  )

  it("names the file after its scope, never after client text", () => {
    expect(filename("status=disputed")).toContain("payments-disputed-")
    expect(filename("status=disputed&scope=all")).toContain("payments-all-")
    expect(filename("search=evil%22name")).toMatch(
      /^attachment; filename="payments-filtered-\d{4}-\d{2}-\d{2}\.csv"$/,
    )
    expect(filename("status=../../etc")).toContain("payments-all-")
  })
})
