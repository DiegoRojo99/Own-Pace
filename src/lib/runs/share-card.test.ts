import { describe, expect, it } from "vitest";
import { newMilestoneBests, routeToPath, splitBarHeights } from "./share-card";

describe("routeToPath", () => {
  it("fits and centers the route inside the padded box", () => {
    // A route along the equator so the latitude correction factor is 1.
    const path = routeToPath([[0, 0], [0, 1], [1, 1]], 100, 100, 10);
    expect(path).toBe("M10.0 90.0 L90.0 90.0 L90.0 10.0");
  });

  it("centers a wide route vertically", () => {
    const path = routeToPath([[0, 0], [0.5, 2]], 100, 100, 10);
    expect(path).toBe("M10.0 60.0 L90.0 40.0");
  });

  it("handles a straight vertical line without dividing by zero", () => {
    const path = routeToPath([[0, 5], [1, 5]], 100, 100, 10);
    expect(path).toBe("M50.0 90.0 L50.0 10.0");
  });

  it("returns null for degenerate input", () => {
    expect(routeToPath([], 100, 100, 10)).toBeNull();
    expect(routeToPath([[1, 2]], 100, 100, 10)).toBeNull();
    expect(routeToPath([[1, 2], [1, 2]], 100, 100, 10)).toBeNull();
    expect(routeToPath([[Number.NaN, 2], [1, 2]], 100, 100, 10)).toBeNull();
    expect(routeToPath([[0, 0], [1, 1]], 10, 10, 10)).toBeNull();
  });
});

describe("splitBarHeights", () => {
  it("scales speeds so the fastest split is 1 and the slowest sits at the floor", () => {
    const heights = splitBarHeights([
      { distance: 1000, movingTime: 300 },
      { distance: 1000, movingTime: 400 },
      { distance: 1000, movingTime: 350 },
    ], 0.5);
    expect(heights?.[0]).toBe(1);
    expect(heights?.[1]).toBe(0.5);
    expect(heights?.[2]).toBeGreaterThan(0.5);
    expect(heights?.[2]).toBeLessThan(1);
  });

  it("returns full-height bars when every split has the same pace", () => {
    expect(splitBarHeights([
      { distance: 1000, movingTime: 300 },
      { distance: 500, movingTime: 150 },
    ])).toEqual([1, 1]);
  });

  it("drops unusable splits and needs at least two bars", () => {
    expect(splitBarHeights([
      { distance: 1000, movingTime: 300 },
      { distance: 0, movingTime: 100 },
    ])).toBeNull();
    expect(splitBarHeights([])).toBeNull();
  });
});

describe("newMilestoneBests", () => {
  it("flags efforts that beat the prior best or are the first at a distance", () => {
    const bests = newMilestoneBests(
      [
        { distanceKey: "5km", duration: 1500 },
        { distanceKey: "1km", duration: 250 },
        { distanceKey: "10km", duration: 3200 },
      ],
      new Map([["5km", 1600], ["10km", 3100]]),
    );
    expect(bests).toEqual([
      { key: "5km", label: "5 km", duration: 1500 },
      { key: "1km", label: "1 km", duration: 250 },
    ]);
  });

  it("orders new bests by distance, longest first", () => {
    const bests = newMilestoneBests(
      [
        { distanceKey: "1km", duration: 250 },
        { distanceKey: "half-marathon", duration: 7200 },
        { distanceKey: "5km", duration: 1500 },
      ],
      new Map(),
    );
    expect(bests.map((best) => best.key)).toEqual(["half-marathon", "5km", "1km"]);
  });

  it("ignores ties and invalid durations", () => {
    expect(newMilestoneBests(
      [{ distanceKey: "5km", duration: 1600 }, { distanceKey: "1km", duration: 0 }],
      new Map([["5km", 1600]]),
    )).toEqual([]);
  });
});
