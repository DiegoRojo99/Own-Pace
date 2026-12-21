import { describe, expect, it } from "vitest"

import { cadenceTrends, heartRatePaceTrends, monthlyTrends, trimEmptyPoints } from "./trends"
import { CADENCE_ANALYSIS_VERSION } from "@/lib/cadence/calculation"

describe("monthly running trends", () => {
  it("uses the selected range even when it predates the default 12 months", () => {
    const runs = [
      { id: "old", name: "Old", startDate: new Date("2023-01-15T00:00:00Z"), distance: 5000, movingTime: 1500, averageHeartrate: 150 },
      { id: "new", name: "New", startDate: new Date("2024-03-15T00:00:00Z"), distance: 5000, movingTime: 1500, averageHeartrate: 150 },
    ]
    const start = runs[0].startDate
    const end = runs[1].startDate
    const months = monthlyTrends(runs, end, start)
    expect(months).toHaveLength(15)
    expect(months[0]).toMatchObject({ month: "2023-01", runCount: 1 })
    expect(months[14]).toMatchObject({ month: "2024-03", runCount: 1 })
    expect(heartRatePaceTrends(runs, end, start).map((point) => point.id)).toEqual(["old", "new"])
  })

  it("returns 12 UTC calendar months and distance-weighted pace and time-weighted heart rate", () => {
    const trends = monthlyTrends([
      { startDate: new Date("2025-04-01T08:00:00Z"), distance: 4000, movingTime: 1600, averageHeartrate: 145 },
      { startDate: new Date("2026-03-01T08:00:00Z"), distance: 5000, movingTime: 1500, averageHeartrate: 150 },
      { startDate: new Date("2026-03-12T08:00:00Z"), distance: 10000, movingTime: 3600, averageHeartrate: 170 },
      { startDate: new Date("2026-03-16T08:00:00Z"), distance: 5000, movingTime: 1500, averageHeartrate: 180 },
      { startDate: new Date("2025-03-31T23:59:59Z"), distance: 2000, movingTime: 800, averageHeartrate: 140 },
    ], new Date("2026-03-15T12:00:00Z"))

    expect(trends).toHaveLength(12)
    expect(trends[0]).toMatchObject({ month: "2025-04", distance: 4000, averagePace: 400, averageHeartrate: 145 })
    expect(trends.at(-1)).toMatchObject({
      month: "2026-03",
      distance: 15000,
      runCount: 2,
      averagePace: 340,
      averageHeartrate: (150 * 1500 + 170 * 3600) / 5100,
    })
    expect(trends[1]).toMatchObject({ month: "2025-05", distance: 0, averagePace: null, averageHeartrate: null })
  })

  it("trims empty months from the edges while keeping interior gaps", () => {
    const points = [null, null, 150, null, 160, null].map((value, month) => ({ month, value }))
    const hasData = (point: { value: number | null }) => point.value !== null
    expect(trimEmptyPoints(points, hasData).map((point) => point.month)).toEqual([2, 3, 4])
    expect(trimEmptyPoints(points, hasData, { trailing: false }).map((point) => point.month)).toEqual([2, 3, 4, 5])
    expect(trimEmptyPoints([{ value: null }], hasData)).toEqual([])
  })
})

describe("heart rate versus pace", () => {
  const run = {
    id: "run", name: "Morning run", startDate: new Date("2026-03-01T08:00:00Z"),
    distance: 5000, movingTime: 1500, averageHeartrate: 150,
  }
  const now = new Date("2026-03-15T12:00:00Z")

  it("keeps individual runs at the same pace rather than averaging them", () => {
    expect(heartRatePaceTrends([run, { ...run, id: "second", averageHeartrate: 160 }], now)).toEqual([
      { id: "run", name: "Morning run", timestamp: run.startDate.getTime(), averagePace: 300, averageHeartrate: 150 },
      { id: "second", name: "Morning run", timestamp: run.startDate.getTime(), averagePace: 300, averageHeartrate: 160 },
    ])
  })

  it("uses the last 12 UTC calendar months and excludes future runs", () => {
    const dates = ["2025-03-31T23:59:59Z", "2025-04-01T00:00:00Z", now.toISOString(), "2026-03-15T12:00:01Z"]
    const points = heartRatePaceTrends(dates.map((date) => ({ ...run, id: date, startDate: new Date(date) })), now)
    expect(points.map((point) => point.id)).toEqual(dates.slice(1, 3))
  })

  it("omits runs without a valid paired pace and heart rate", () => {
    const invalid = [
      { averageHeartrate: null }, { averageHeartrate: 0 }, { averageHeartrate: -1 },
      { averageHeartrate: NaN }, { averageHeartrate: Infinity },
      { distance: 0 }, { distance: -1 }, { distance: NaN }, { distance: Infinity },
      { movingTime: 0 }, { movingTime: -1 }, { movingTime: NaN }, { movingTime: Infinity },
      { startDate: new Date("invalid") },
    ]
    expect(heartRatePaceTrends(invalid.map((values) => ({ ...run, ...values })), now)).toEqual([])
    expect(heartRatePaceTrends([], now)).toEqual([])
  })
})

it("orders cadence trends by activity time, converts seconds to minutes, and preserves missing-data gaps", () => {
  const missing = { runningTime: null, walkingTime: null, stoppedTime: null, firstRunningTime: null, lastRunningTime: null, cadenceSource: null }
  const analyzed = { cadenceVersion: CADENCE_ANALYSIS_VERSION, cadenceSource: "CADENCE" as const, elapsedTime: 750, movingTime: 720 }
  const runs = [
    { id: "later", name: "Later run", startDate: new Date("2026-02-01T12:00:00Z"), cadenceChecked: false, ...analyzed, ...missing },
    { id: "first", name: "First run", startDate: new Date("2026-01-01T12:00:00Z"), cadenceChecked: true, ...analyzed,
      runningTime: 600, walkingTime: 120, stoppedTime: 30, firstRunningTime: 360, lastRunningTime: 240 },
    { id: "middle", name: "No cadence", startDate: new Date("2026-01-15T12:00:00Z"), cadenceChecked: true, ...analyzed, ...missing },
    { id: "walk", name: "Walking-only run", startDate: new Date("2026-03-01T12:00:00Z"), cadenceChecked: true, ...analyzed,
      runningTime: 0, walkingTime: 120, stoppedTime: 0, firstRunningTime: 0, lastRunningTime: 0 },
  ]
  const trends = cadenceTrends(runs)
  expect(trends.map((point) => point.id)).toEqual(["first", "middle", "later", "walk"])
  expect(trends[0]).toMatchObject({
    name: "First run", timestamp: runs[1].startDate.getTime(), status: "available",
    runningMinutes: 10, walkingMinutes: 2, stoppedMinutes: 0.5, firstRunningMinutes: 6, lastRunningMinutes: 4,
  })
  expect(trends[1]).toMatchObject({ status: "unavailable", firstRunningMinutes: null, lastRunningMinutes: null })
  expect(trends[2]).toMatchObject({ status: "pending", runningMinutes: null, walkingMinutes: null })
  expect(trends[3]).toMatchObject({ status: "available", runningMinutes: 0, firstRunningMinutes: 0, lastRunningMinutes: 0 })
  expect(runs[0].id).toBe("later")
})

it("hides stale cached results until recalculated and distinguishes speed estimates", () => {
  const base = {
    name: "Run", startDate: new Date("2026-01-01T12:00:00Z"), cadenceChecked: true,
    runningTime: 120, walkingTime: 60, stoppedTime: 90, firstRunningTime: 60, lastRunningTime: 60,
    elapsedTime: 200, movingTime: 180,
    cadenceSource: "SPEED" as const,
  }
  const trends = cadenceTrends([
    { ...base, id: "old", cadenceVersion: CADENCE_ANALYSIS_VERSION - 1 },
    { ...base, id: "new", cadenceVersion: CADENCE_ANALYSIS_VERSION },
  ])
  expect(trends.find((point) => point.id === "old")).toMatchObject({
    status: "pending", source: null, runningMinutes: null, walkingMinutes: null, stoppedMinutes: 20 / 60, firstRunningMinutes: null, lastRunningMinutes: null,
  })
  expect(trends.find((point) => point.id === "new")).toMatchObject({ status: "available", source: "SPEED", runningMinutes: 2, stoppedMinutes: 20 / 60 })
})

it("uses valid activity summaries for stopped time even when streams are unavailable", () => {
  const base = {
    id: "run", name: "Run", startDate: new Date("2026-01-01T12:00:00Z"),
    cadenceChecked: true, cadenceVersion: CADENCE_ANALYSIS_VERSION, cadenceSource: null,
    runningTime: null, walkingTime: null, firstRunningTime: null, lastRunningTime: null,
    elapsedTime: 120, movingTime: 100,
  }
  expect(cadenceTrends([base])[0]).toMatchObject({ status: "unavailable", stoppedMinutes: 20 / 60 })
  expect(cadenceTrends([{ ...base, movingTime: 120 }])[0].stoppedMinutes).toBe(0)
  for (const invalid of [
    { movingTime: -1 }, { movingTime: 121 }, { movingTime: NaN },
    { elapsedTime: -1 }, { elapsedTime: Infinity },
  ]) {
    expect(cadenceTrends([{ ...base, ...invalid }])[0].stoppedMinutes).toBeNull()
  }
})
