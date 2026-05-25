import * as XLSX from 'xlsx';
import type { DataSourceConfig, SheetItem } from '../workspace/types';
import { cellKey, evaluateCellValue } from './formulas';
import type { EditorSheet, WorkbookFile } from './types';

const DEFAULT_MIN_ROWS = 30;
const DEFAULT_MIN_COLS = 14;

export async function importWorkbookFile(file: File): Promise<WorkbookFile> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array', cellFormula: true, cellDates: true });

  const sheets: EditorSheet[] = wb.SheetNames.map((sheetName, sheetIdx) => {
    const ws = wb.Sheets[sheetName];
    const ref = ws['!ref'];
    const cells: Record<string, string> = {};
    let maxRow = 0;
    let maxCol = 0;

    if (ref) {
      const range = XLSX.utils.decode_range(ref);
      maxRow = range.e.r + 1;
      maxCol = range.e.c + 1;

      for (let r = range.s.r; r <= range.e.r; r += 1) {
        for (let c = range.s.c; c <= range.e.c; c += 1) {
          const addr = XLSX.utils.encode_cell({ r, c });
          const cell = ws[addr];
          if (!cell) continue;
          if (cell.f) {
            cells[cellKey(r, c)] = `=${cell.f}`;
          } else if (cell.v instanceof Date) {
            const d = cell.v;
            cells[cellKey(r, c)] = `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`;
          } else if (cell.v !== undefined && cell.v !== null) {
            cells[cellKey(r, c)] = String(cell.v);
          }
        }
      }
    }

    return {
      id: `sheet-${Date.now()}-${sheetIdx}`,
      name: sheetName,
      rows: Math.max(DEFAULT_MIN_ROWS, Math.min(200, maxRow + 10)),
      cols: Math.max(DEFAULT_MIN_COLS, Math.min(40, maxCol + 4)),
      cells,
      styles: {},
    };
  });

  if (sheets.length === 0) {
    sheets.push({
      id: `sheet-${Date.now()}-0`,
      name: 'Sheet1',
      rows: DEFAULT_MIN_ROWS,
      cols: DEFAULT_MIN_COLS,
      cells: {},
      styles: {},
    });
  }

  return {
    id: `wb-${Date.now()}`,
    name: file.name,
    sheets,
    updatedAt: new Date().toISOString(),
  };
}

export function exportWorkbookToXlsx(workbook: WorkbookFile): void {
  const wb = XLSX.utils.book_new();

  for (const sheet of workbook.sheets) {
    const ws: XLSX.WorkSheet = {};
    let maxR = 0;
    let maxC = 0;
    let hasData = false;

    for (const [key, raw] of Object.entries(sheet.cells)) {
      if (raw === '') continue;
      const decoded = XLSX.utils.decode_cell(key);
      maxR = Math.max(maxR, decoded.r);
      maxC = Math.max(maxC, decoded.c);
      hasData = true;

      if (raw.startsWith('=')) {
        const computed = evaluateCellValue(key, sheet.cells);
        const num = Number(computed);
        ws[key] = {
          t: Number.isFinite(num) && computed !== '' ? 'n' : 's',
          f: raw.slice(1),
          v: Number.isFinite(num) && computed !== '' ? num : computed,
        };
      } else {
        const num = Number(raw);
        if (raw.trim() !== '' && Number.isFinite(num)) {
          ws[key] = { t: 'n', v: num };
        } else {
          ws[key] = { t: 's', v: raw };
        }
      }
    }

    if (hasData) {
      ws['!ref'] = XLSX.utils.encode_range({
        s: { r: 0, c: 0 },
        e: { r: maxR, c: maxC },
      });
    }

    XLSX.utils.book_append_sheet(wb, ws, sheet.name.slice(0, 31) || 'Sheet1');
  }

  const fileName = workbook.name.toLowerCase().endsWith('.xlsx')
    ? workbook.name
    : `${workbook.name.replace(/\.(xls|csv)$/i, '') || 'workbook'}.xlsx`;
  XLSX.writeFile(wb, fileName);
}

export function exportSheetToCsv(sheet: EditorSheet, workbookName: string): void {
  let maxR = 0;
  let maxC = 0;
  for (const [key, val] of Object.entries(sheet.cells)) {
    if (!val) continue;
    const decoded = XLSX.utils.decode_cell(key);
    maxR = Math.max(maxR, decoded.r);
    maxC = Math.max(maxC, decoded.c);
  }

  const lines: string[] = [];
  for (let r = 0; r <= maxR; r += 1) {
    const rowValues: string[] = [];
    for (let c = 0; c <= maxC; c += 1) {
      const evaluated = evaluateCellValue(cellKey(r, c), sheet.cells);
      const escaped = /[",\n]/.test(evaluated)
        ? `"${evaluated.replace(/"/g, '""')}"`
        : evaluated;
      rowValues.push(escaped);
    }
    lines.push(rowValues.join(','));
  }

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const base = workbookName.replace(/\.(xlsx|xls|csv)$/i, '') || 'sheet';
  link.download = `${base}_${sheet.name}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function workbookToDataSource(workbook: WorkbookFile): DataSourceConfig {
  const sheets: SheetItem[] = workbook.sheets.map((sheet, idx) => {
    let maxR = 0;
    let maxC = 0;
    for (const [key, val] of Object.entries(sheet.cells)) {
      if (!val) continue;
      const decoded = XLSX.utils.decode_cell(key);
      maxR = Math.max(maxR, decoded.r);
      maxC = Math.max(maxC, decoded.c);
    }

    const headers: string[] = [];
    for (let c = 0; c <= maxC; c += 1) {
      const raw = evaluateCellValue(cellKey(0, c), sheet.cells).trim();
      headers.push(raw || `Column ${c + 1}`);
    }

    const rows: Record<string, string | number | null>[] = [];
    for (let r = 1; r <= maxR; r += 1) {
      const record: Record<string, string | number | null> = {};
      let nonEmpty = false;
      for (let c = 0; c <= maxC; c += 1) {
        const val = evaluateCellValue(cellKey(r, c), sheet.cells);
        if (val !== '') nonEmpty = true;
        const num = Number(val);
        record[headers[c]] =
          val !== '' && Number.isFinite(num) ? num : val === '' ? null : val;
      }
      if (nonEmpty) rows.push(record);
    }

    const columns = headers.map((name) => {
      const numericCount = rows.filter((r) => typeof r[name] === 'number').length;
      return {
        name,
        type:
          rows.length > 0 && numericCount / rows.length >= 0.7
            ? ('number' as const)
            : ('string' as const),
      };
    });

    return {
      id: `${sheet.id}-${idx}`,
      name: sheet.name,
      columns,
      rows,
      totalRows: rows.length,
    };
  });

  return {
    name: workbook.name.replace(/\.(xlsx|xls|csv)$/i, '') || 'workbook',
    connectorLabel: 'Excel Editor',
    sheets,
    autoLoadModel: false,
  };
}
