export type PaceSplit = {
  unit: "km" | "minutes"
  amount: string
  pace: string
}

export function calculatePaceSplits(splits: readonly PaceSplit[]) {
  if (splits.length === 0) return null

  let meters = 0
  let seconds = 0
  for (const split of splits) {
    const amount = /^(?:\d+\.?\d*|\.\d+)$/.test(split.amount.trim()) ? Number(split.amount) : NaN
    const match = /^(\d+):([0-5]\d)$/.exec(split.pace.trim())
    const pace = match ? Number(match[1]) * 60 + Number(match[2]) : NaN
    if (!Number.isFinite(amount) || amount <= 0 || !Number.isFinite(pace) || pace <= 0) return null

    const splitSeconds = split.unit === "minutes" ? amount * 60 : amount * pace
    const splitMeters = split.unit === "km" ? amount * 1000 : (splitSeconds / pace) * 1000
    if (!Number.isFinite(splitMeters) || splitMeters <= 0 || !Number.isFinite(splitSeconds) || splitSeconds <= 0) return null
    meters += splitMeters
    seconds += splitSeconds
  }

  return Number.isFinite(meters) && Number.isFinite(seconds) ? { meters, seconds } : null
}
