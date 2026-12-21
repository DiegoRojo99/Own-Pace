import { renderToStaticMarkup } from "react-dom/server"
import { beforeEach, expect, it, vi } from "vitest"
import RunDetailPage from "./page"

const mocks = vi.hoisted(() => ({ getRun: vi.fn(), count: vi.fn() }))
vi.mock("@/lib/session", () => ({ requireUser: async () => ({ id: "user" }) }))
vi.mock("@/lib/runs/runs", () => ({ getRun: mocks.getRun }))
vi.mock("@/lib/db", () => ({ db: { userTile: { count: mocks.count } } }))
vi.mock("@/components/run-details-form", () => ({ RunDetailsForm: () => null }))
vi.mock("@/components/share-run-card", () => ({ ShareRunCard: () => null }))
vi.mock("@/components/split-pace-chart", () => ({
  SplitPaceChart: ({ data }: { data: { index: number }[] }) => <div>Chart splits: {data.map((split) => split.index).join(",")}</div>,
}))

const run = {
  id: "run", name: "Run", startDate: new Date("2026-01-01T00:00:00Z"),
  distance: 3000, movingTime: 600, elapsedTime: 600, elevationGain: 0,
  averageHeartrate: null, detailFetched: true,
}
const split = (index: number, movingTime: number, averageHeartrate: number | null = null) => ({
  id: String(index), index, movingTime, distance: 1000, elevationDifference: 0, averageHeartrate,
})

beforeEach(() => {
  vi.resetAllMocks()
  mocks.count.mockResolvedValue(0)
})

it("hides short splits from the table, chart, and heart-rate column while retaining the 15-second boundary", async () => {
  mocks.getRun.mockResolvedValue({ ...run, splits: [split(1, 300), split(2, 15), split(3, 14, 150)] })
  const html = renderToStaticMarkup(await RunDetailPage({ params: Promise.resolve({ id: "run" }) }))
  expect(html).toContain("Chart splits: 1,2")
  expect(html).toContain(">0:15<")
  expect(html).not.toContain(">0:14<")
  expect(html).not.toContain("Avg. heart rate")
})

it("explains when every split is hidden and preserves the no-splits message", async () => {
  mocks.getRun.mockResolvedValueOnce({ ...run, splits: [split(1, 14)] })
    .mockResolvedValueOnce({ ...run, splits: [] })
  const hidden = renderToStaticMarkup(await RunDetailPage({ params: Promise.resolve({ id: "run" }) }))
  const missing = renderToStaticMarkup(await RunDetailPage({ params: Promise.resolve({ id: "run" }) }))
  expect(hidden).toContain("No splits have at least 15 seconds of moving time.")
  expect(hidden).not.toContain("Chart splits:")
  expect(missing).toContain("Strava doesn&#x27;t have kilometer splits")
})
