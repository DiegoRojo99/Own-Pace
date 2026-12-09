import { paceSecondsPerKm } from "@/lib/format";
import { milestoneDistances } from "@/lib/milestones/calculation";

// Projects a GPS route onto an SVG path that fits a box, preserving the
// route's shape (equirectangular projection corrected for latitude).
export function routeToPath(
  points: readonly [number, number][],
  width: number,
  height: number,
  padding: number,
): string | null {
  if (points.length < 2) return null;
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  for (const [lat, lng] of points) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
  }

  const stretch = Math.cos(((minLat + maxLat) / 2) * (Math.PI / 180));
  const spanX = (maxLng - minLng) * stretch;
  const spanY = maxLat - minLat;
  const innerWidth = width - 2 * padding;
  const innerHeight = height - 2 * padding;
  if (innerWidth <= 0 || innerHeight <= 0) return null;
  const scale = Math.min(
    spanX > 0 ? innerWidth / spanX : Infinity,
    spanY > 0 ? innerHeight / spanY : Infinity,
  );
  // All points are in the same spot; there is no shape to draw.
  if (!Number.isFinite(scale)) return null;

  const offsetX = padding + (innerWidth - spanX * scale) / 2;
  const offsetY = padding + (innerHeight - spanY * scale) / 2;
  const segments = points.map(([lat, lng], index) => {
    const x = offsetX + (lng - minLng) * stretch * scale;
    const y = offsetY + (maxLat - lat) * scale;
    return `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
  });
  return segments.join(" ");
}

// Relative bar heights per split where taller means faster, scaled into
// [floor, 1] so pace differences stay visible. Splits without a usable
// pace are dropped.
export function splitBarHeights(
  splits: readonly { distance: number; movingTime: number }[],
  floor = 0.35,
): number[] | null {
  const speeds: number[] = [];
  for (const split of splits) {
    const pace = paceSecondsPerKm(split.distance, split.movingTime);
    if (pace !== null) speeds.push(1 / pace);
  }
  if (speeds.length < 2) return null;
  const min = Math.min(...speeds);
  const max = Math.max(...speeds);
  if (max === min) return speeds.map(() => 1);
  return speeds.map((speed) => floor + ((1 - floor) * (speed - min)) / (max - min));
}

// Milestone efforts on this run that beat every effort from earlier runs
// (or are the first at that distance), longest distances first.
export function newMilestoneBests(
  efforts: readonly { distanceKey: string; duration: number }[],
  priorBest: ReadonlyMap<string, number>,
): { key: string; label: string; duration: number }[] {
  const bests: { key: string; label: string; duration: number; meters: number }[] = [];
  for (const distance of milestoneDistances) {
    const effort = efforts.find((item) => item.distanceKey === distance.key);
    if (!effort || !Number.isFinite(effort.duration) || effort.duration <= 0) continue;
    const prior = priorBest.get(distance.key);
    if (prior !== undefined && effort.duration >= prior) continue;
    bests.push({ key: distance.key, label: distance.label, duration: effort.duration, meters: distance.meters });
  }
  return bests
    .sort((a, b) => b.meters - a.meters)
    .map(({ key, label, duration }) => ({ key, label, duration }));
}
