import { renderToStaticMarkup } from "react-dom/server"
import { expect, it, vi } from "vitest"
import { CadenceTrendsChart } from "./cadence-trends-chart"

vi.mock("recharts", async () => {
  const { Fragment } = await import("react")
  return {
    Bar: Fragment, BarChart: Fragment, CartesianGrid: Fragment, Legend: Fragment,
    Line: Fragment, LineChart: Fragment, ResponsiveContainer: Fragment, XAxis: Fragment,
    YAxis: ({ tickFormatter }: { tickFormatter: (value: number) => string }) => <div>Axis: {tickFormatter(24.2)}</div>,
    Tooltip: ({ formatter }: { formatter: (value: number) => string }) => <div>Tooltip: {formatter(60.2)}</div>,
  }
})

it.each(["totals", "bouts"] as const)("formats %s axes and tooltips as durations", (metric) => {
  const html = renderToStaticMarkup(<CadenceTrendsChart data={[]} metric={metric} />)
  expect(html).toContain("Axis: 24:12")
  expect(html).toContain("Tooltip: 1:00:12")
})
