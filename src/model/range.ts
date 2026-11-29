import { addMonths, dateNumber } from "./dates";
import type { RangePreset } from "./types";

export interface DateWindow {
  from: string;
  to: string;
  /** Details-panel kicker, e.g. "1 year ago". */
  label: string;
  /** The moment the details panel describes when no marker is selected. */
  anchor: string;
}

const LOOKBACK: Partial<Record<RangePreset, number>> = {
  "1M": 1,
  "1Y": 12,
  "2Y": 24,
  "5Y": 60,
};

const LABELS: Partial<Record<RangePreset, string>> = {
  "1M": "1 month ago",
  "1Y": "1 year ago",
  "2Y": "2 years ago",
  "5Y": "5 years ago",
  ALL: "Full span",
  CUSTOM: "Custom range",
};

/**
 * Windows end at the same distance *after* today as they start before it,
 * so a 1Y view can still show near-term projections. All covers every point.
 */
export function describeRange(
  preset: RangePreset,
  today: string,
  custom?: { from?: string; to?: string },
  allDates: string[] = [],
): DateWindow {
  if (preset === "ALL") {
    const sorted = [...allDates].filter(Boolean).sort();
    const from = sorted[0] ?? today;
    const to = sorted[sorted.length - 1] ?? today;
    return { from, to, label: "Full span", anchor: from };
  }
  if (preset === "CUSTOM") {
    let from = custom?.from || today;
    let to = custom?.to || from;
    if (from > to) {
      const swap = from;
      from = to;
      to = swap;
    }
    return { from, to, label: "Custom range", anchor: from };
  }
  const months = LOOKBACK[preset] ?? 12;
  const from = addMonths(today, -months);
  const to = addMonths(today, months);
  return { from, to, label: LABELS[preset] ?? "Range", anchor: from };
}

export function inWindow(date: string, window: DateWindow): boolean {
  return date >= window.from && date <= window.to;
}

export function filterByRange<T extends { date: string }>(items: T[], window: DateWindow): T[] {
  return items.filter((item) => inWindow(item.date, window));
}

/** Nearest item to `anchor`. Ties go to the earlier date. */
export function nearestTo<T extends { date: string }>(items: T[], anchor: string): T | undefined {
  if (items.length === 0) return undefined;
  const target = dateNumber(anchor);
  return [...items].sort((a, b) => {
    const da = Math.abs(dateNumber(a.date) - target);
    const db = Math.abs(dateNumber(b.date) - target);
    if (da !== db) return da - db;
    return a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
  })[0];
}
