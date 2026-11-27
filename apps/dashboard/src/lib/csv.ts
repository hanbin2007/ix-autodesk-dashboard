/** Builds a CSV file and hands it to the browser as a download. */
import { downloadBlob } from './download';

function cell(value: unknown): string {
  const text = value == null ? '' : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  return [headers, ...rows].map((row) => row.map(cell).join(',')).join('\r\n');
}

export function downloadCsv(fileName: string, headers: string[], rows: unknown[][]): void {
  // A byte-order mark so Excel reads the file as UTF-8.
  downloadBlob(fileName, new Blob([`﻿${toCsv(headers, rows)}`], { type: 'text/csv;charset=utf-8' }));
}
