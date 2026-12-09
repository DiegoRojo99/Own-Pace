import { ImageResponse } from "next/og";

import { auth } from "@/auth";
import { runTypes } from "@/lib/activity-types";
import { db } from "@/lib/db";
import { formatDate, formatDistance, formatDuration, formatPace } from "@/lib/format";
import { decodePolyline } from "@/lib/polyline";
import { newMilestoneBests, routeToPath, splitBarHeights } from "@/lib/runs/share-card";

const SIZE = 1080;
const PADDING = 72;
const ROUTE_WIDTH = SIZE - 2 * PADDING;
const ROUTE_HEIGHT = 420;

const colors = {
  background: "linear-gradient(150deg, #0b1512 0%, #10241b 60%, #0b1512 100%)",
  accent: "#54d2a0",
  text: "#f4faf7",
  muted: "#8aa396",
  pillBorder: "#2b5a45",
};

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) return Response.json({ error: "Unauthorized" }, { status: 401 });

  // The URL supplies an ID, not authorization to read it.
  const run = await db.activity.findUnique({
    where: { id, userId: session.user.id, type: { in: runTypes } },
    include: { splits: { orderBy: { index: "asc" } }, milestoneEfforts: true },
  });
  if (!run) return Response.json({ error: "Not found" }, { status: 404 });

  // Milestone efforts on this run that beat every earlier run.
  const keys = run.milestoneEfforts.map((effort) => effort.distanceKey);
  const prior = keys.length
    ? await db.milestoneEffort.groupBy({
      by: ["distanceKey"],
      where: {
        distanceKey: { in: keys },
        activity: { userId: session.user.id, startDate: { lt: run.startDate } },
      },
      _min: { duration: true },
    })
    : [];
  const priorBest = new Map<string, number>();
  for (const group of prior) {
    if (group._min.duration !== null) priorBest.set(group.distanceKey, group._min.duration);
  }
  const bests = newMilestoneBests(run.milestoneEfforts, priorBest).slice(0, 3);

  let path: string | null = null;
  try {
    path = routeToPath(decodePolyline(run.summaryPolyline ?? ""), ROUTE_WIDTH, ROUTE_HEIGHT, 16);
  } catch {
    path = null;
  }
  const bars = splitBarHeights(run.splits);
  const fastestBar = bars ? bars.indexOf(Math.max(...bars)) : -1;

  const name = run.name.length > 70 ? `${run.name.slice(0, 69)}…` : run.name;
  const stats = [
    { label: "Distance", value: formatDistance(run.distance) },
    { label: "Time", value: formatDuration(run.movingTime) },
    { label: "Pace", value: formatPace(run.distance, run.movingTime) },
  ];
  const secondary = [
    { label: "Elevation", value: `${Math.round(run.elevationGain).toLocaleString("en-US")} m` },
    ...(run.averageHeartrate !== null ? [{ label: "Avg heart rate", value: `${Math.round(run.averageHeartrate)} bpm` }] : []),
  ];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          padding: PADDING,
          background: colors.background,
          color: colors.text,
          fontSize: 28,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", color: colors.accent, fontSize: 26, letterSpacing: 7 }}>OWN PACE</div>
          <div style={{ display: "flex", color: colors.muted, fontSize: 26 }}>{formatDate(run.startDate)}</div>
        </div>
        <div style={{ display: "flex", marginTop: 14, fontSize: 46, fontWeight: 700, lineHeight: 1.15 }}>{name}</div>

        <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", marginTop: 20 }}>
          {path ? (
            <svg width={ROUTE_WIDTH} height={ROUTE_HEIGHT} viewBox={`0 0 ${ROUTE_WIDTH} ${ROUTE_HEIGHT}`}>
              <path d={path} fill="none" stroke={colors.accent} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ) : (
            <div style={{ display: "flex", color: colors.muted, fontSize: 26 }}>No GPS route for this run</div>
          )}
        </div>

        <div style={{ display: "flex", marginTop: 20 }}>
          {stats.map((stat, index) => (
            <div key={stat.label} style={{ display: "flex", flexDirection: "column", flex: 1, alignItems: index === 0 ? "flex-start" : index === stats.length - 1 ? "flex-end" : "center" }}>
              <div style={{ display: "flex", color: colors.muted, fontSize: 24, letterSpacing: 3 }}>{stat.label.toUpperCase()}</div>
              <div style={{ display: "flex", fontSize: 60, fontWeight: 700, marginTop: 4 }}>{stat.value}</div>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", marginTop: 18, gap: 36 }}>
          {secondary.map((stat) => (
            <div key={stat.label} style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
              <div style={{ display: "flex", color: colors.muted, fontSize: 24 }}>{stat.label}</div>
              <div style={{ display: "flex", fontSize: 30, fontWeight: 700 }}>{stat.value}</div>
            </div>
          ))}
        </div>

        {bests.length > 0 && (
          <div style={{ display: "flex", marginTop: 26, gap: 14, flexWrap: "wrap" }}>
            {bests.map((best) => (
              <div
                key={best.key}
                style={{
                  display: "flex",
                  border: `2px solid ${colors.pillBorder}`,
                  borderRadius: 999,
                  padding: "10px 22px",
                  color: colors.accent,
                  fontSize: 26,
                  backgroundColor: "rgba(84, 210, 160, 0.08)",
                }}
              >
                New {best.label} best — {formatDuration(best.duration)}
              </div>
            ))}
          </div>
        )}

        {bars && (
          <div style={{ display: "flex", alignItems: "flex-end", gap: 5, marginTop: 28, height: 72 }}>
            {bars.map((height, index) => (
              <div
                key={index}
                style={{
                  display: "flex",
                  flex: 1,
                  height: Math.round(height * 72),
                  borderRadius: 4,
                  backgroundColor: index === fastestBar ? colors.text : colors.accent,
                  opacity: index === fastestBar ? 1 : 0.65,
                }}
              />
            ))}
          </div>
        )}
      </div>
    ),
    {
      width: SIZE,
      height: SIZE,
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Disposition": "inline",
      },
    },
  );
}
