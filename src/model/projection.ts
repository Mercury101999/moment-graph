import type { Point } from "./types";

/** A point is a projection when its calendar date is after today. Today itself is actual. */
export function isProjectionDate(date: string, today: string): boolean {
  return date > today;
}

export interface LineSegment {
  from: Point;
  to: Point;
  dashed: boolean;
}

/**
 * The stroke turns dashed on any segment whose later point is still in the future,
 * including the segment that crosses from the last actual reading into the forecast.
 */
export function lineSegments(points: Point[], today: string): LineSegment[] {
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  const segments: LineSegment[] = [];
  for (let i = 1; i < sorted.length; i += 1) {
    const from = sorted[i - 1];
    const to = sorted[i];
    segments.push({ from, to, dashed: isProjectionDate(to.date, today) });
  }
  return segments;
}
