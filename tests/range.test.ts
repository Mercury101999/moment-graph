import { describe, expect, it } from "vitest";
import { addMonths } from "../src/model/dates";
import { describeRange, filterByRange } from "../src/model/range";

const points = [
  { date: "1999-06-01", value: 1 },
  { date: "2024-01-01", value: 2 },
  { date: "2026-03-01", value: 3 },
  { date: "2026-06-01", value: 4 },
  { date: "2027-06-01", value: 5 },
  { date: "2030-01-01", value: 6 },
];

describe("range filtering", () => {
  it("clamps month math to real calendar days", () => {
    expect(addMonths("2026-03-31", -1)).toBe("2026-02-28");
    expect(addMonths("2026-01-15", -1)).toBe("2025-12-15");
    expect(addMonths("2024-01-31", 1)).toBe("2024-02-29");
  });

  it("windows look backward and the same distance forward", () => {
    const today = "2026-06-15";
    const year = describeRange("1Y", today);
    expect(year).toMatchObject({ from: "2025-06-15", to: "2027-06-15", label: "1 year ago", anchor: "2025-06-15" });
    expect(filterByRange(points, year).map((point) => point.date)).toEqual(["2026-03-01", "2026-06-01", "2027-06-01"]);

    const month = describeRange("1M", "2026-03-31");
    expect(month.from).toBe("2026-02-28");
    expect(month.to).toBe("2026-04-30");
    expect(month.label).toBe("1 month ago");

    expect(describeRange("2Y", today).label).toBe("2 years ago");
    expect(describeRange("5Y", today).from).toBe("2021-06-15");
    expect(describeRange("5Y", today).to).toBe("2031-06-15");
  });

  it("covers the whole span, and swaps an inverted custom range", () => {
    const all = describeRange("ALL", "2026-06-15", undefined, points.map((point) => point.date));
    expect(all).toMatchObject({ from: "1999-06-01", to: "2030-01-01", label: "Full span", anchor: "1999-06-01" });
    expect(filterByRange(points, all)).toHaveLength(points.length);

    const custom = describeRange("CUSTOM", "2026-06-15", { from: "2030-01-01", to: "1999-06-01" });
    expect(custom.from).toBe("1999-06-01");
    expect(custom.to).toBe("2030-01-01");
    expect(filterByRange(points, custom)).toHaveLength(points.length);
  });
});
