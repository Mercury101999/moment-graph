import type { Point, Series } from "./types";
import { isISODate } from "./dates";

export interface CsvPoint {
  date: string;
  series: string;
  value: number;
  note?: string;
}

export interface CsvTable {
  points: CsvPoint[];
  /** "long" is date,series,value. "wide" is date plus one column per series. */
  layout: "long" | "wide";
}

const DATE_HEADERS = new Set(["date", "time", "timestamp", "day"]);
const SERIES_HEADERS = new Set(["series", "name", "metric", "category"]);
const VALUE_HEADERS = new Set(["value", "amount", "val", "y"]);
const NOTE_HEADERS = new Set(["note", "notes", "comment", "label", "story"]);

export class CsvError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CsvError";
  }
}

function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

export function parseCsvRows(text: string): string[][] {
  const source = stripBom(text).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const firstLine = source.split("\n").find((line) => line.trim()) ?? "";
  const commas = (firstLine.match(/,/g) ?? []).length;
  const semis = (firstLine.match(/;/g) ?? []).length;
  const delim = semis > commas ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (inQuotes) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += char;
      }
      continue;
    }
    if (char === '"') {
      inQuotes = true;
      continue;
    }
    if (char === delim) {
      row.push(cell.trim());
      cell = "";
      continue;
    }
    if (char === "\n") {
      row.push(cell.trim());
      if (row.some((value) => value !== "")) rows.push(row);
      row = [];
      cell = "";
      continue;
    }
    cell += char;
  }
  row.push(cell.trim());
  if (row.some((value) => value !== "")) rows.push(row);
  return rows;
}

function headerIndex(headers: string[], names: Set<string>): number {
  return headers.findIndex((header) => names.has(header.trim().toLowerCase()));
}

/** Excel serial dates: days since 1899-12-30 (the convention that absorbs the 1900 leap bug). */
export function excelSerialToISO(serial: number): string {
  const epoch = Date.UTC(1899, 11, 30);
  return new Date(epoch + Math.round(serial) * 86_400_000).toISOString().slice(0, 10);
}

export function parseDateCell(value: string): string | null {
  const text = value.trim();
  if (!text) return null;
  if (isISODate(text)) return text;
  const ymd = text.match(/^(\d{4})[/.](\d{1,2})[/.](\d{1,2})$/);
  if (ymd) {
    const iso = `${ymd[1]}-${ymd[2].padStart(2, "0")}-${ymd[3].padStart(2, "0")}`;
    return isISODate(iso) ? iso : null;
  }
  const mdy = text.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/);
  if (mdy) {
    let month = Number(mdy[1]);
    let day = Number(mdy[2]);
    // If the first number cannot be a month, treat the cell as D/M/YYYY (common in European Excel).
    if (month > 12 && day <= 12) {
      const swap = month;
      month = day;
      day = swap;
    }
    const iso = `${mdy[3]}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return isISODate(iso) ? iso : null;
  }
  if (/^\d+(\.\d+)?$/.test(text)) {
    const serial = Number(text);
    if (serial >= 20_000 && serial <= 80_000) return excelSerialToISO(serial);
  }
  return null;
}

function parseNumberCell(value: string): number | null {
  let text = value.trim().replace(/\s/g, "");
  if (!text) return null;
  text = text.replace(/[$€£]/g, "");
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(text)) text = text.replace(/,/g, "");
  else if (/^\d+,\d+$/.test(text)) text = text.replace(",", ".");
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}

export function parseCsv(text: string): CsvTable {
  const rows = parseCsvRows(text);
  if (rows.length < 2) throw new CsvError("CSV needs a header row and at least one data row.");
  const headers = rows[0] ?? [];
  const dateIdx = headerIndex(headers, DATE_HEADERS);
  if (dateIdx < 0) throw new CsvError("CSV needs a date column (date, time, or day).");
  const seriesIdx = headerIndex(headers, SERIES_HEADERS);
  const valueIdx = headerIndex(headers, VALUE_HEADERS);
  const noteIdx = headerIndex(headers, NOTE_HEADERS);
  if (seriesIdx >= 0 && valueIdx >= 0) {
    return { layout: "long", points: parseLong(rows.slice(1), dateIdx, seriesIdx, valueIdx, noteIdx) };
  }
  return { layout: "wide", points: parseWide(headers, rows.slice(1), dateIdx, noteIdx) };
}

function parseLong(rows: string[][], dateIdx: number, seriesIdx: number, valueIdx: number, noteIdx: number): CsvPoint[] {
  const points: CsvPoint[] = [];
  rows.forEach((row, index) => {
    const date = parseDateCell(row[dateIdx] ?? "");
    const series = (row[seriesIdx] ?? "").trim();
    const value = parseNumberCell(row[valueIdx] ?? "");
    if (!date || !series || value == null) {
      if ((row[dateIdx] ?? "").trim() || series || (row[valueIdx] ?? "").trim()) {
        throw new CsvError(`Row ${index + 2} needs a date, a series name, and a number.`);
      }
      return;
    }
    const note = noteIdx >= 0 ? (row[noteIdx] ?? "").trim() : "";
    points.push({ date, series, value, ...(note ? { note } : {}) });
  });
  if (points.length === 0) throw new CsvError("No data rows found.");
  return points;
}

function parseWide(headers: string[], rows: string[][], dateIdx: number, noteIdx: number): CsvPoint[] {
  const seriesCols = headers
    .map((header, index) => ({ header: header.trim(), index }))
    .filter((col) => col.index !== dateIdx && col.index !== noteIdx && col.header);
  if (seriesCols.length === 0) throw new CsvError("Wide CSV needs a date column and at least one series column.");
  const points: CsvPoint[] = [];
  rows.forEach((row, index) => {
    const date = parseDateCell(row[dateIdx] ?? "");
    if (!date) {
      if (row.some((cell) => cell.trim())) throw new CsvError(`Row ${index + 2} has an unreadable date.`);
      return;
    }
    const note = noteIdx >= 0 ? (row[noteIdx] ?? "").trim() : "";
    seriesCols.forEach((col) => {
      const raw = row[col.index] ?? "";
      if (!raw.trim()) return;
      const value = parseNumberCell(raw);
      if (value == null) throw new CsvError(`Row ${index + 2}, column "${col.header}" is not a number.`);
      points.push({ date, series: col.header, value, ...(note ? { note } : {}) });
    });
  });
  if (points.length === 0) throw new CsvError("No data rows found.");
  return points;
}

function escapeCell(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

/** Long format: date,series,value,note. Opens cleanly in Excel and Google Sheets. */
export function seriesToCsv(series: Series[]): string {
  const lines = ["date,series,value,note"];
  const rows = series.flatMap((item) =>
    item.points.map((point) => ({
      date: point.date,
      series: item.name,
      value: point.value,
      note: point.note ?? "",
    })),
  );
  rows.sort((a, b) => a.date.localeCompare(b.date) || a.series.localeCompare(b.series));
  for (const row of rows) {
    lines.push([row.date, escapeCell(row.series), String(row.value), escapeCell(row.note)].join(","));
  }
  return `${lines.join("\n")}\n`;
}

export function csvPointsToDrafts(points: CsvPoint[]): { name: string; points: Point[] }[] {
  const byName = new Map<string, CsvPoint[]>();
  for (const point of points) {
    const key = point.series.trim();
    const list = byName.get(key) ?? [];
    list.push(point);
    byName.set(key, list);
  }
  return [...byName.entries()].map(([name, list]) => {
    const byDate = new Map<string, CsvPoint>();
    for (const point of list) byDate.set(point.date, point);
    const drafted: Point[] = [...byDate.values()]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((point) => ({
        id: "",
        date: point.date,
        value: point.value,
        ...(point.note ? { note: point.note } : {}),
      }));
    return { name, points: drafted };
  });
}
