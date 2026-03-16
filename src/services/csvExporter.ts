import fs from "node:fs/promises";
import path from "node:path";

import { config } from "../config";

export interface ExportCsvInput {
  jobId: string;
  sourceUrl: string;
  status: string;
  result: unknown;
}

export interface ExportCsvResult {
  fileName: string;
  filePath: string;
  rowCount: number;
}

type CsvRow = Record<string, string>;

const sanitizeFileSegment = (value: string): string => value.replace(/[^a-zA-Z0-9-_]/g, "-");

const flattenValue = (value: unknown): string => {
  if (value === null || value === undefined) {
    return "";
  }

  if (typeof value === "string") {
    return value;
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  return JSON.stringify(value);
};

const flattenRecord = (value: unknown, prefix = ""): CsvRow => {
  if (value === null || value === undefined) {
    return prefix ? { [prefix]: "" } : {};
  }

  if (typeof value !== "object") {
    return prefix ? { [prefix]: flattenValue(value) } : { value: flattenValue(value) };
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return prefix ? { [prefix]: "[]" } : { value: "[]" };
    }

    return prefix ? { [prefix]: JSON.stringify(value) } : { value: JSON.stringify(value) };
  }

  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length === 0) {
    return prefix ? { [prefix]: "{}" } : {};
  }

  return entries.reduce<CsvRow>((accumulator, [key, nestedValue]) => {
    const nextKey = prefix ? `${prefix}.${key}` : key;

    if (nestedValue && typeof nestedValue === "object" && !Array.isArray(nestedValue)) {
      Object.assign(accumulator, flattenRecord(nestedValue, nextKey));
      return accumulator;
    }

    accumulator[nextKey] = flattenValue(nestedValue);
    return accumulator;
  }, {});
};

const normalizeRows = (input: ExportCsvInput): CsvRow[] => {
  const baseFields = {
    jobId: input.jobId,
    sourceUrl: input.sourceUrl,
    status: input.status,
  };

  if (Array.isArray(input.result)) {
    return input.result.map((entry) => ({
      ...baseFields,
      ...flattenRecord(entry),
    }));
  }

  return [
    {
      ...baseFields,
      ...flattenRecord(input.result),
    },
  ];
};

const escapeCsvCell = (value: string): string => {
  const escaped = value.replace(/"/g, '""');
  return /[",\n]/.test(escaped) ? `"${escaped}"` : escaped;
};

const buildCsv = (rows: CsvRow[]): string => {
  const headers = Array.from(new Set(rows.flatMap((row) => Object.keys(row))));
  const lines = [headers.map(escapeCsvCell).join(",")];

  for (const row of rows) {
    const line = headers.map((header) => escapeCsvCell(row[header] ?? "")).join(",");
    lines.push(line);
  }

  return `${lines.join("\n")}\n`;
};

export const exportCrawlResultToCsv = async (input: ExportCsvInput): Promise<ExportCsvResult> => {
  await fs.mkdir(config.exportDir, { recursive: true });

  const rows = normalizeRows(input);
  const csv = buildCsv(rows);
  const timestamp = new Date().toISOString().replace(/[.:]/g, "-");
  const fileName = `crawl-${sanitizeFileSegment(input.jobId)}-${timestamp}.csv`;
  const filePath = path.join(config.exportDir, fileName);

  await fs.writeFile(filePath, csv, "utf8");
  console.info("Crawl result exported to CSV", { filePath, rowCount: rows.length });

  return {
    fileName,
    filePath,
    rowCount: rows.length,
  };
};