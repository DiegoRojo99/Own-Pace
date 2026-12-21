import Link from "next/link"
import { CadenceActions } from "@/components/cadence-actions"
import { CadenceTrendsChart } from "@/components/cadence-trends-chart"
import { HeartRatePaceChart } from "@/components/heart-rate-pace-chart"
import { PageHeading } from "@/components/page-heading"
import { MonthlyTrendsChart } from "@/components/monthly-trends-chart"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { BOUT_GAP_SECONDS, MIN_BOUT_SECONDS, RUNNING_CADENCE, RUNNING_PACE_SECONDS } from "@/lib/cadence/calculation"
import { formatDuration, formatPaceValue } from "@/lib/format"
import { filterRunsByDate } from "@/lib/runs/filters"
import { getRuns } from "@/lib/runs/runs"
import { requireUser } from "@/lib/session"
import { cadenceTrends, heartRatePaceTrends, monthlyTrends, trimEmptyPoints } from "@/lib/runs/trends"

const formatDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })
const formatMinutes = (value: number | null) => value === null ? "—" : formatDuration(value * 60)

export default async function TrendsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const user = await requireUser()
  const allRuns = await getRuns(user.id)
  const params = await searchParams
  const from = typeof params.from === "string" ? params.from : ""
  const to = typeof params.to === "string" ? params.to : ""
  const filtered = filterRunsByDate(allRuns, from, to)
  const runs = filtered.runs
  const now = new Date()
  const hasDateFilter = Boolean(from || to)
  const bounds = runs.reduce((range, run) => ({
    first: Math.min(range.first, run.startDate.getTime()),
    last: Math.max(range.last, run.startDate.getTime()),
  }), { first: Infinity, last: -Infinity })
  const rangeStart = hasDateFilter && runs.length ? new Date(bounds.first) : undefined
  const rangeEnd = hasDateFilter && runs.length ? new Date(bounds.last) : now
  const trends = monthlyTrends(runs, rangeEnd, rangeStart)
  const heartRatePace = heartRatePaceTrends(runs, rangeEnd, rangeStart)
  // Keep recent zero-distance months so inactivity stays visible; line metrics can't plot empty months.
  const distanceTrends = trimEmptyPoints(trends, (point) => point.distance > 0, { trailing: false })
  const paceTrends = trimEmptyPoints(trends, (point) => point.averagePace !== null)
  const heartRateTrends = trimEmptyPoints(trends, (point) => point.averageHeartrate !== null)
  const cadence = cadenceTrends(runs)
  const pending = cadence.filter((point) => point.status === "pending").length
  const unavailable = cadence.filter((point) => point.status === "unavailable").length
  const available = cadence.length - pending - unavailable
  const estimated = cadence.filter((point) => point.status === "available" && point.source === "SPEED").length
  const allCadence = cadenceTrends(allRuns)
  const allPending = allCadence.filter((point) => point.status === "pending").length
  const allUnavailable = allCadence.filter((point) => point.status === "unavailable").length

  return (
    <div className="space-y-7">
      <PageHeading eyebrow="Training analysis" title="Trends" description="Track your monthly training and how your running and walking change over time." />
      <form key={`${from}:${to}`} className="space-y-4 rounded-xl border border-border bg-muted/30 p-4" aria-label="Filter trends by date">
        <div className="flex flex-wrap items-end gap-4">
          <label className="text-sm font-medium">Start date (UTC)
            <input className="mt-1 block h-10 rounded-lg border border-border bg-background px-3 text-sm" type="date" name="from" defaultValue={from} />
          </label>
          <label className="text-sm font-medium">End date (UTC)
            <input className="mt-1 block h-10 rounded-lg border border-border bg-background px-3 text-sm" type="date" name="to" defaultValue={to} />
          </label>
          <Button type="submit">Apply dates</Button>
          <Button asChild variant="outline"><Link href="/trends">Clear dates</Link></Button>
        </div>
        <p className="text-sm text-muted-foreground">Dates are inclusive. {hasDateFilter ? `Showing ${runs.length} of ${allRuns.length} runs.` : "Without dates, monthly charts show the last 12 months."}</p>
        {filtered.error && <p role="alert" className="text-sm text-destructive">{filtered.error}</p>}
      </form>
      {runs.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>{allRuns.length === 0 ? "No trends yet" : "No runs in this date range"}</CardTitle>
            <CardDescription>{allRuns.length === 0 ? "Sync your Strava runs to see your training history." : "Adjust or clear the dates to see your training history."}</CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <section aria-label="Monthly running trends" className="grid gap-4 lg:grid-cols-2">
          <Card className="min-w-0">
            <CardHeader>
              <CardTitle>Monthly distance</CardTitle>
              <CardDescription>{hasDateFilter ? "Running volume within the selected dates" : "Running volume across up to the last 12 calendar months"}</CardDescription>
            </CardHeader>
            <CardContent><MonthlyTrendsChart data={distanceTrends} metric="distance" /></CardContent>
          </Card>
          <Card className="min-w-0">
            <CardHeader>
              <CardTitle>Average pace</CardTitle>
              <CardDescription>Combined moving time divided by distance for each month</CardDescription>
            </CardHeader>
            <CardContent><MonthlyTrendsChart data={paceTrends} metric="pace" /></CardContent>
          </Card>
          <Card className="min-w-0">
            <CardHeader>
              <CardTitle>Average heart rate</CardTitle>
              <CardDescription>Average run heart rate, weighted by moving time</CardDescription>
            </CardHeader>
            <CardContent><MonthlyTrendsChart data={heartRateTrends} metric="heartrate" /></CardContent>
          </Card>
          <Card className="min-w-0">
            <CardHeader>
              <CardTitle>Heart rate vs pace</CardTitle>
              <CardDescription>Average heart rate compared with average pace for each run</CardDescription>
            </CardHeader>
            <CardContent><HeartRatePaceChart data={heartRatePace} /></CardContent>
          </Card>
        </section>
      )}
      <p className="text-sm text-muted-foreground">Monthly periods use UTC. Pace includes runs with valid distance and moving time; heart rate includes runs where Strava provided an average.</p>
      {runs.length > 0 && (
        <section aria-labelledby="cadence-heading" className="space-y-4">
          <div className="space-y-2">
            <h2 id="cadence-heading" className="text-2xl font-semibold tracking-tight">Running &amp; walking</h2>
            <p className="text-sm text-muted-foreground">
              Moving samples at {RUNNING_CADENCE} steps/min or above count as running; below counts as walking.
              Strava run cadence is doubled to total steps/min. When cadence is absent, speed is used instead:
              {" "}{formatPaceValue(RUNNING_PACE_SECONDS)} or faster counts as running. Speed-based results are estimates, not measured cadence.
            </p>
            <p className="text-sm text-muted-foreground" role="status">
              {available} of {runs.length} runs analyzed ({estimated} speed estimates) · {pending} pending or needing recalculation · {unavailable} without usable streams
            </p>
            <p className="text-sm text-muted-foreground">Analysis actions process all runs, including those outside the selected dates.</p>
            <CadenceActions pending={allPending} unavailable={allUnavailable} />
          </div>
          {available > 0 ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <Card className="min-w-0">
                <CardHeader>
                  <CardTitle>Running vs walking per activity</CardTitle>
                  <CardDescription>Minutes spent running and walking in each imported run</CardDescription>
                </CardHeader>
                <CardContent><CadenceTrendsChart data={cadence} metric="totals" /></CardContent>
              </Card>
              <Card className="min-w-0">
                <CardHeader>
                  <CardTitle>Opening &amp; closing running bouts</CardTitle>
                  <CardDescription>Your first and last sustained running bouts, ignoring brief interruptions</CardDescription>
                </CardHeader>
                <CardContent><CadenceTrendsChart data={cadence} metric="bouts" /></CardContent>
              </Card>
            </div>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>No running &amp; walking trends yet</CardTitle>
                <CardDescription>
                  {pending > 0 ? "Analyze your runs using the updated calculation, five at a time. Older results stay hidden until recalculated." : "Strava did not provide usable time, moving, and cadence or speed/distance streams. You can retry unavailable runs."}
                </CardDescription>
              </CardHeader>
            </Card>
          )}
          <p className="text-sm text-muted-foreground">
            Bouts bridge walking or stopped interruptions of up to {BOUT_GAP_SECONDS} seconds and must contain at least {MIN_BOUT_SECONDS} seconds of running.
            Walking and stopped seconds never count toward running duration; this tolerance does not change running/walking totals.
            First and last bouts ignore walking warm-ups, cool-downs, and short running bursts. A single qualifying bout counts as both; no qualifying bouts is shown as zero.
            Running and walking use intervals between Strava samples, so their total may differ from the activity&apos;s reported moving time.
            Stopped time is Strava&apos;s elapsed time minus moving time, independently of the streams.
            Speed uses Strava&apos;s smoothed velocity where available, otherwise distance changes over time.
            Missing cadence alone no longer excludes a run. Runs without any usable classification streams leave gaps in the lines.
          </p>
          <details className="rounded-xl border bg-card p-4">
            <summary className="cursor-pointer text-sm font-medium">View per-activity durations</summary>
            <p className="mt-3 text-xs text-muted-foreground">Breakdown: <span className="font-medium text-green-700 dark:text-green-400">green running</span> · <span className="font-medium text-amber-700 dark:text-amber-400">amber walking</span> · <span className="font-medium text-red-700 dark:text-red-400">red stopped</span>. Bars compare these independently calculated durations; their sum may differ from elapsed time. Durations are minutes:seconds or hours:minutes:seconds.</p>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Activity (UTC)</TableHead>
                  <TableHead>Running</TableHead>
                  <TableHead>Walking</TableHead>
                  <TableHead>Stopped</TableHead>
                  <TableHead>Duration breakdown</TableHead>
                  <TableHead>First running bout</TableHead>
                  <TableHead>Last running bout</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cadence.map((point) => (
                  <TableRow key={point.id}>
                    <TableCell>
                      <Link href={`/runs/${point.id}`} className="font-medium text-primary hover:underline">{point.name}</Link>
                      <p className="text-xs text-muted-foreground">{formatDate.format(new Date(point.timestamp))}</p>
                    </TableCell>
                    <TableCell>{formatMinutes(point.runningMinutes)}</TableCell>
                    <TableCell>{formatMinutes(point.walkingMinutes)}</TableCell>
                    <TableCell>{formatMinutes(point.stoppedMinutes)}</TableCell>
                    <TableCell className="min-w-48">
                      {point.status === "available" && point.runningMinutes !== null && point.walkingMinutes !== null && point.stoppedMinutes !== null ? (() => {
                        const total = point.runningMinutes + point.walkingMinutes + point.stoppedMinutes
                        return total > 0 ? (
                          <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted" role="img" aria-label={`Running ${formatMinutes(point.runningMinutes)}, walking ${formatMinutes(point.walkingMinutes)}, stopped ${formatMinutes(point.stoppedMinutes)}`}>
                            <span className="bg-green-600" style={{ width: `${point.runningMinutes / total * 100}%` }} />
                            <span className="bg-amber-500" style={{ width: `${point.walkingMinutes / total * 100}%` }} />
                            <span className="bg-red-600" style={{ width: `${point.stoppedMinutes / total * 100}%` }} />
                          </div>
                        ) : <span className="text-muted-foreground">No sampled time</span>
                      })() : <span className="text-muted-foreground">{point.status === "pending" ? "Needs analysis" : point.status === "unavailable" ? "No usable streams" : "Invalid activity time"}</span>}
                    </TableCell>
                    <TableCell>{formatMinutes(point.firstRunningMinutes)}</TableCell>
                    <TableCell>{formatMinutes(point.lastRunningMinutes)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </details>
        </section>
      )}
    </div>
  )
}
