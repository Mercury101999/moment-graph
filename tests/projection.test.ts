import { describe, expect, it } from "vitest";
import { isProjectionDate, lineSegments } from "../src/model/projection";
import type { Point } from "../src/model/types";

const points: Point[] = [
  { id: "a", date: "1999-01-01", value: 1 },
  { id: "b", date: "2026-11-29", value: 2 },
  { id: "c", date: "2028-01-01", value: 3 },
  { id: "d", date: "2030-01-01", value: 4 },
];

describe("projection flags", () => {
  it("treats only dates after today as projections", () => {
    const today = "2026-11-29";
    expect(isProjectionDate("1999-01-01", today)).toBe(false);
    expect(isProjectionDate("2026-11-29", today)).toBe(false);
    expect(isProjectionDate("2026-11-30", today)).toBe(true);
    expect(isProjectionDate("2030-01-01", today)).toBe(true);
  });

  it("dashes the segment that enters the forecast and every segment after it", () => {
    const segments = lineSegments(points, "2026-11-29");
    expect(segments.map((segment) => [segment.from.id, segment.to.id, segment.dashed])).toEqual([
      ["a", "b", false],
      ["b", "c", true],
      ["c", "d", true],
    ]);
  });
});
