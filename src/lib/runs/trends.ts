import { paceSecondsPerKm } from "@/lib/format"
import { CADENCE_ANALYSIS_VERSION, type CadenceDurations, type RunWalkSource } from "@/lib/cadence/calculation"

type CadenceRun = {
  id: string
  name: string
  startDate: Date
  cadenceChecked: boolean
  cadenceVersion: number
  cadenceSource: RunWalkSource | null
  elapsedTime: number
  movingTime: number
} & { [Key in keyof Omit<CadenceDurations, "stoppedTime">]: number | null }

export function cadenceTrends(runs: readonly CadenceRun[]) {
  return [...runs]
    .sort((a, b) => a.startDate.getTime() - b.startDate.getTime() || a.id.localeCompare(b.id))
    .map((run) => {
      const current = run.cadenceChecked && run.cadenceVersion >= CADENCE_ANALYSIS_VERSION
      const validSummary = Number.isFinite(run.elapsedTime) && Number.isFinite(run.movingTime) &&
        run.movingTime >= 0 && run.elapsedTime >= run.movingTime
      return {
        id: run.id,
        name: run.name,
        timestamp: run.startDate.getTime(),
        status: !current ? "pending" : run.runningTime === null ? "unavailable" : "available",
        source: current ? run.cadenceSource : null,
        runningMinutes: !current || run.runningTime === null ? null : run.runningTime / 60,
        walkingMinutes: !current || run.walkingTime === null ? null : run.walkingTime / 60,
        stoppedMinutes: validSummary ? (run.elapsedTime - run.movingTime) / 60 : null,
        firstRunningMinutes: !current || run.firstRunningTime === null ? null : run.firstRunningTime / 60,
        lastRunningMinutes: !current || run.lastRunningTime === null ? null : run.lastRunningTime / 60,
      }
    })
}

export type TrendRun = {
  startDate: Date
  distance: number
  movingTime: number
  averageHeartrate: number | null
}

const monthCount = 12

export function heartRatePaceTrends(runs: readonly (TrendRun & { id: string; name: string })[], now: Date, startDate?: Date) {
  const start = startDate?.getTime() ?? Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthCount + 1, 1)
  return runs.flatMap((run) => {
    const timestamp = run.startDate.getTime()
    const averagePace = paceSecondsPerKm(run.distance, run.movingTime)
    if (!Number.isFinite(timestamp) || timestamp < start || timestamp > now.getTime() ||
      averagePace === null || run.averageHeartrate === null ||
      !Number.isFinite(run.averageHeartrate) || run.averageHeartrate <= 0) return []

    return [{
      id: run.id,
      name: run.name,
      timestamp,
      averagePace,
      averageHeartrate: run.averageHeartrate,
    }]
  })
}

export function trimEmptyPoints<T>(points: readonly T[], hasData: (point: T) => boolean, { trailing = true } = {}) {
  const first = points.findIndex(hasData)
  if (first === -1) return []
  let last = points.length - 1
  if (trailing) while (!hasData(points[last])) last--
  return points.slice(first, last + 1)
}

export function monthlyTrends(runs: readonly TrendRun[], now: Date, startDate?: Date) {
  const currentMonth = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
  const count = startDate
    ? (now.getUTCFullYear() - startDate.getUTCFullYear()) * 12 + now.getUTCMonth() - startDate.getUTCMonth() + 1
    : monthCount
  const months = Array.from({ length: Math.max(0, count) }, (_, index) => {
    const start = new Date(currentMonth)
    start.setUTCMonth(start.getUTCMonth() - (count - index - 1))
    return {
      month: start.toISOString().slice(0, 7),
      distance: 0,
      runCount: 0,
      pacedDistance: 0,
      pacedTime: 0,
      heartRateTime: 0,
      heartRateMovingTime: 0,
    }
  })

  const monthIndexes = new Map(months.map((month, index) => [month.month, index]))
  for (const run of runs) {
    const month = run.startDate.toISOString().slice(0, 7)
    const index = monthIndexes.get(month)
    if (index === undefined || run.startDate.getTime() > now.getTime() || (startDate && run.startDate < startDate)) continue

    const bucket = months[index]
    bucket.runCount++
    if (Number.isFinite(run.distance) && run.distance > 0) bucket.distance += run.distance
    if (Number.isFinite(run.distance) && run.distance > 0 && Number.isFinite(run.movingTime) && run.movingTime > 0) {
      bucket.pacedDistance += run.distance
      bucket.pacedTime += run.movingTime
      if (run.averageHeartrate !== null && Number.isFinite(run.averageHeartrate) && run.averageHeartrate > 0) {
        bucket.heartRateTime += run.averageHeartrate * run.movingTime
        bucket.heartRateMovingTime += run.movingTime
      }
    }
  }

  return months.map(({ month, distance, runCount, pacedDistance, pacedTime, heartRateTime, heartRateMovingTime }) => ({
    month,
    distance,
    runCount,
    averagePace: paceSecondsPerKm(pacedDistance, pacedTime),
    averageHeartrate: heartRateMovingTime > 0 ? heartRateTime / heartRateMovingTime : null,
  }))
}
