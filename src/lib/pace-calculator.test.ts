import { describe, expect, it } from "vitest"

import { calculatePaceSplits } from "./pace-calculator"
import { formatPace } from "./format"

describe("pace calculator", () => {
  it("combines distance and time splits using distance-weighted pace", () => {
    const result = calculatePaceSplits([
      { unit: "km", amount: "5", pace: "5:00" },
      { unit: "minutes", amount: "12", pace: "6:00" },
      { unit: "km", amount: ".5", pace: "4:30" },
    ])
    expect(result?.meters).toBe(7500)
    expect(result?.seconds).toBe(2355)
    expect(formatPace(result!.meters, result!.seconds)).toBe("5:14 /km")
  })

  it("accepts fractional minutes and seconds-only paces", () => {
    expect(calculatePaceSplits([{ unit: "minutes", amount: "1.5", pace: "0:30" }]))
      .toEqual({ meters: 3000, seconds: 90 })
  })

  it("does not return partial totals for incomplete or invalid splits", () => {
    const valid = { unit: "km" as const, amount: "1", pace: "5:00" }
    expect(calculatePaceSplits([])).toBeNull()
    for (const split of [
      { ...valid, amount: "" },
      { ...valid, amount: "0" },
      { ...valid, amount: "-1" },
      { ...valid, amount: "1e999" },
      { ...valid, pace: "" },
      { ...valid, pace: "5:60" },
      { ...valid, pace: "0:00" },
      { ...valid, pace: "5.5" },
    ]) {
      expect(calculatePaceSplits([valid, split])).toBeNull()
    }
  })
})
