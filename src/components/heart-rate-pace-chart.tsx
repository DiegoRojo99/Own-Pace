"use client"

import { CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from "recharts"

import { formatDate, formatPaceValue } from "@/lib/format"
import type { heartRatePaceTrends } from "@/lib/runs/trends"

type Point = ReturnType<typeof heartRatePaceTrends>[number]
const formatHeartRate = (value: number) => `${Math.round(value)} bpm`

export function HeartRatePaceChart({ data }: { data: Point[] }) {
  const points = new Map(data.map((point) => [point.id, point]))
  const hasTrendLine = new Set(data.map((point) => point.averagePace)).size > 1
  if (data.length === 0) {
    return <p className="flex h-60 items-center justify-center text-sm text-muted-foreground sm:h-72">No runs with both pace and heart rate in the last 12 months</p>
  }

  return (
    <figure className="min-w-0">
      <div className="h-60 min-w-0 sm:h-72">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <ScatterChart margin={{ top: 10, right: 12, bottom: 4, left: 0 }} aria-label="Average heart rate versus average pace per run">
            <CartesianGrid stroke="var(--color-border)" />
            <XAxis
              type="number"
              dataKey="averagePace"
              name="Average pace"
              reversed
              domain={["dataMin - 10", "dataMax + 10"]}
              tickFormatter={formatPaceValue}
              tickLine={false}
              tickMargin={8}
              minTickGap={14}
              stroke="var(--color-muted-foreground)"
              fontSize={12}
            />
            <YAxis
              type="number"
              dataKey="averageHeartrate"
              name="Average heart rate"
              domain={["auto", "auto"]}
              allowDecimals={false}
              tickFormatter={formatHeartRate}
              tickLine={false}
              axisLine={false}
              stroke="var(--color-muted-foreground)"
              fontSize={12}
              width={62}
            />
            <Tooltip
              cursor={{ stroke: "var(--color-border)", strokeDasharray: "3 3" }}
              content={({ active, payload }) => {
                const point = points.get(payload?.[0]?.payload.id)
                if (!active || !point) return null
                return (
                  <div className="max-w-[min(18rem,70vw)] rounded-lg border bg-card p-3 text-sm text-card-foreground">
                    <p className="font-medium">{point.name}</p>
                    <p className="text-muted-foreground">{formatDate(new Date(point.timestamp))}</p>
                    <p>Average pace: {formatPaceValue(point.averagePace)}</p>
                    <p>Average heart rate: {formatHeartRate(point.averageHeartrate)}</p>
                  </div>
                )
              }}
            />
            <Scatter
              data={data}
              name="Runs"
              fill="var(--color-primary)"
              line={hasTrendLine ? { stroke: "var(--color-chart-2)", strokeWidth: 2, strokeDasharray: "6 3" } : false}
              lineType="fitting"
              isAnimationActive={false}
            />
          </ScatterChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="mt-1 text-center text-xs text-muted-foreground">
        One dot per run in the last 12 calendar months · Faster paces on the right
        <br />
        {hasTrendLine ? "Dashed line: linear best fit" : "A best-fit line needs runs at different paces"}
      </figcaption>
    </figure>
  )
}
