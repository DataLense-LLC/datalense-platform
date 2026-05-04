import * as XLSX from 'xlsx';
import type {
  CellValue,
  ColumnDataType,
  ColumnSchema,
  DataSourceConfig,
  SheetItem,
  TableRelationship,
} from './types';

const MAX_PREVIEW_ROWS = 1000;

const DATE_PATTERN =
  /^\d{1,4}[-/]\d{1,2}[-/]\d{1,4}(?:[T\s]\d{1,2}:\d{2}(?::\d{2})?)?$/;

export function stripFileExtension(fileName: string): string {
  return fileName.replace(/\.(xlsx|xls|xlsm|xlsb|csv)$/i, '');
}

function slugify(value: string, fallback: string): string {
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || fallback;
}

function formatDateValue(value: Date): string {
  const month = value.getMonth() + 1;
  const day = value.getDate();
  const year = value.getFullYear();
  return `${month}/${day}/${year}`;
}

function formatStringDate(value: string): string {
  const match = value.match(/^0?(\d{1,2})\/0?(\d{1,2})\/(\d{4})$/);
  if (match) {
    return `${Number(match[1])}/${Number(match[2])}/${match[3]}`;
  }
  return value;
}

function inferColumnType(values: unknown[]): ColumnDataType {
  const sample = values
    .filter((value) => value !== null && value !== undefined && String(value).trim() !== '')
    .slice(0, 50);

  if (sample.length === 0) return 'string';

  let dateCount = 0;
  let numberCount = 0;

  for (const value of sample) {
    if (value instanceof Date && !Number.isNaN(value.getTime())) {
      dateCount += 1;
    } else if (typeof value === 'number' && Number.isFinite(value)) {
      numberCount += 1;
    } else if (typeof value === 'string') {
      const trimmed = value.trim();
      if (DATE_PATTERN.test(trimmed)) {
        dateCount += 1;
      } else if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
        numberCount += 1;
      }
    }
  }

  if (dateCount / sample.length >= 0.7) return 'date';
  if (numberCount / sample.length >= 0.8) return 'number';
  return 'string';
}

function normalizeCellValue(raw: unknown, type: ColumnDataType): CellValue {
  if (raw === null || raw === undefined) return null;
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return formatDateValue(raw);
  }
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  const text = String(raw);
  if (type === 'date') {
    return formatStringDate(text.trim());
  }
  if (type === 'number') {
    const trimmed = text.trim();
    if (trimmed === '') return null;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : text;
  }
  return text;
}

export function inferRelationship(
  leftTable: SheetItem,
  rightTable: SheetItem
): TableRelationship {
  const leftCols = leftTable.columns ?? [];
  const rightCols = rightTable.columns ?? [];

  const rightMap = new Map<string, string>();
  for (const col of rightCols) {
    rightMap.set(col.name.trim().toLowerCase(), col.name);
  }

  const sharedPairs: Array<{ left: string; right: string; score: number }> = [];

  for (const col of leftCols) {
    const normalized = col.name.trim().toLowerCase();
    const matchedRight = rightMap.get(normalized);
    if (matchedRight) {
      let score = 1;
      if (normalized === 'order id') score = 4;
      else if (normalized.endsWith(' id') || normalized === 'id') score = 3;
      else if (normalized === 'region') score = 2;
      sharedPairs.push({ left: col.name, right: matchedRight, score });
    }
  }

  sharedPairs.sort((a, b) => b.score - a.score);

  const bestLeft = sharedPairs[0]?.left ?? leftCols[0]?.name ?? '';
  const bestRight = sharedPairs[0]?.right ?? rightCols[0]?.name ?? '';

  return {
    id: `rel-${leftTable.id}-${rightTable.id}`,
    leftTableId: leftTable.id,
    rightTableId: rightTable.id,
    conditions: [
      {
        id: `cond-${leftTable.id}-${rightTable.id}-0`,
        leftField: bestLeft,
        operator: '=',
        rightField: bestRight,
      },
    ],
    cardinality: 'Many',
    referentialIntegrity: 'Some',
  };
}

export function inferRelationships(sheets: SheetItem[]): TableRelationship[] {
  if (sheets.length < 2) return [];
  const root = sheets[0];
  return sheets.slice(1).map((sheet) => inferRelationship(root, sheet));
}

export async function parseExcelFile(file: File): Promise<DataSourceConfig> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, {
    type: 'array',
    cellDates: true,
  });

  const sheets: SheetItem[] = workbook.SheetNames.map((sheetName, sheetIndex) => {
    const worksheet = workbook.Sheets[sheetName];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
      header: 1,
      defval: null,
      raw: true,
      blankrows: false,
    });

    if (matrix.length === 0) {
      return {
        id: slugify(sheetName, `sheet-${sheetIndex + 1}`),
        name: sheetName,
        columns: [],
        rows: [],
        totalRows: 0,
      };
    }

    const headerRow = matrix[0] ?? [];
    const rawColumnNames = headerRow.map((cell, colIndex) => {
      const text = cell === null || cell === undefined ? '' : String(cell).trim();
      return text || `Column ${colIndex + 1}`;
    });

    const dataRows = matrix.slice(1);
    const columns: ColumnSchema[] = rawColumnNames.map((colName, colIndex) => ({
      name: colName,
      type: inferColumnType(dataRows.map((row) => row[colIndex])),
    }));

    const rows = dataRows.slice(0, MAX_PREVIEW_ROWS).map((row) => {
      const record: Record<string, CellValue> = {};
      columns.forEach((col, colIndex) => {
        record[col.name] = normalizeCellValue(row[colIndex], col.type);
      });
      return record;
    });

    return {
      id: `${slugify(sheetName, `sheet-${sheetIndex + 1}`)}-${sheetIndex}`,
      name: sheetName,
      columns,
      rows,
      totalRows: dataRows.length,
    };
  });

  const connectorLabel = /\.csv$/i.test(file.name) ? 'Text file' : 'Microsoft Excel';
  const relationships = inferRelationships(sheets);

  return {
    name: stripFileExtension(file.name),
    connectorLabel,
    sheets,
    autoLoadModel: true,
    relationships,
  };
}

export const SAMPLE_SUPERSTORE_SOURCE: DataSourceConfig = {
  name: 'sample_-_superstore',
  connectorLabel: 'Microsoft Excel',
  autoLoadModel: true,
  sheets: [
    {
      id: 'orders-0',
      name: 'Orders',
      totalRows: 6,
      columns: [
        { name: 'Row ID', type: 'number' },
        { name: 'Order ID', type: 'string' },
        { name: 'Order Date', type: 'date' },
        { name: 'Ship Date', type: 'date' },
        { name: 'Ship Mode', type: 'string' },
        { name: 'Customer ID', type: 'string' },
        { name: 'Customer Name', type: 'string' },
        { name: 'Segment', type: 'string' },
        { name: 'Country/Region', type: 'string' },
        { name: 'City', type: 'string' },
        { name: 'State/Province', type: 'string' },
        { name: 'Postal Code', type: 'string' },
        { name: 'Region', type: 'string' },
        { name: 'Product ID', type: 'string' },
        { name: 'Category', type: 'string' },
        { name: 'Sub-Category', type: 'string' },
        { name: 'Product Name', type: 'string' },
        { name: 'Sales', type: 'number' },
        { name: 'Quantity', type: 'number' },
        { name: 'Discount', type: 'number' },
        { name: 'Profit', type: 'number' },
      ],
      rows: [
        {
          'Row ID': 1,
          'Order ID': 'US-2023-103800',
          'Order Date': '1/3/2023',
          'Ship Date': '1/7/2023',
          'Ship Mode': 'Standard Class',
          'Customer ID': 'DP-13000',
          'Customer Name': 'Darren Powers',
          Segment: 'Consumer',
          'Country/Region': 'United States',
          City: 'Houston',
          'State/Province': 'Texas',
          'Postal Code': '77095',
          Region: 'Central',
          'Product ID': 'OFF-PA-10000174',
          Category: 'Office Supplies',
          'Sub-Category': 'Paper',
          'Product Name': 'Message Book, Wirebound, Four 5 1/2" X 4" Forms/Pg.',
          Sales: 16.448,
          Quantity: 2,
          Discount: 0.2,
          Profit: 5.5512,
        },
        {
          'Row ID': 2,
          'Order ID': 'US-2023-112326',
          'Order Date': '1/4/2023',
          'Ship Date': '1/8/2023',
          'Ship Mode': 'Standard Class',
          'Customer ID': 'PO-19195',
          'Customer Name': 'Phillina Ober',
          Segment: 'Home Office',
          'Country/Region': 'United States',
          City: 'Naperville',
          'State/Province': 'Illinois',
          'Postal Code': '60540',
          Region: 'Central',
          'Product ID': 'OFF-BI-10004094',
          Category: 'Office Supplies',
          'Sub-Category': 'Binders',
          'Product Name': 'GBC Standard Plastic Binding Systems Combs',
          Sales: 3.54,
          Quantity: 2,
          Discount: 0.8,
          Profit: -5.487,
        },
        {
          'Row ID': 3,
          'Order ID': 'US-2023-112326',
          'Order Date': '1/4/2023',
          'Ship Date': '1/8/2023',
          'Ship Mode': 'Standard Class',
          'Customer ID': 'PO-19195',
          'Customer Name': 'Phillina Ober',
          Segment: 'Home Office',
          'Country/Region': 'United States',
          City: 'Naperville',
          'State/Province': 'Illinois',
          'Postal Code': '60540',
          Region: 'Central',
          'Product ID': 'OFF-LA-10003223',
          Category: 'Office Supplies',
          'Sub-Category': 'Labels',
          'Product Name': 'Avery 508',
          Sales: 11.784,
          Quantity: 3,
          Discount: 0.2,
          Profit: 4.2717,
        },
        {
          'Row ID': 4,
          'Order ID': 'US-2023-112326',
          'Order Date': '1/4/2023',
          'Ship Date': '1/8/2023',
          'Ship Mode': 'Standard Class',
          'Customer ID': 'PO-19195',
          'Customer Name': 'Phillina Ober',
          Segment: 'Home Office',
          'Country/Region': 'United States',
          City: 'Naperville',
          'State/Province': 'Illinois',
          'Postal Code': '60540',
          Region: 'Central',
          'Product ID': 'OFF-ST-10002743',
          Category: 'Office Supplies',
          'Sub-Category': 'Storage',
          'Product Name': 'SAFCO Boltless Steel Shelving',
          Sales: 272.736,
          Quantity: 3,
          Discount: 0.2,
          Profit: -64.7748,
        },
        {
          'Row ID': 5,
          'Order ID': 'US-2023-141817',
          'Order Date': '1/5/2023',
          'Ship Date': '1/12/2023',
          'Ship Mode': 'Standard Class',
          'Customer ID': 'MB-18085',
          'Customer Name': 'Mick Brown',
          Segment: 'Consumer',
          'Country/Region': 'United States',
          City: 'Philadelphia',
          'State/Province': 'Pennsylvania',
          'Postal Code': '19143',
          Region: 'East',
          'Product ID': 'OFF-AR-10003478',
          Category: 'Office Supplies',
          'Sub-Category': 'Art',
          'Product Name': 'Avery Hi-Liter EverBold Pen Style Highlighters',
          Sales: 19.536,
          Quantity: 3,
          Discount: 0.2,
          Profit: 4.884,
        },
        {
          'Row ID': 6,
          'Order ID': 'US-2023-167199',
          'Order Date': '1/6/2023',
          'Ship Date': '1/10/2023',
          'Ship Mode': 'Standard Class',
          'Customer ID': 'ME-17320',
          'Customer Name': 'Maria Etezadi',
          Segment: 'Home Office',
          'Country/Region': 'United States',
          City: 'Henderson',
          'State/Province': 'Kentucky',
          'Postal Code': '42420',
          Region: 'South',
          'Product ID': 'FUR-CH-10004063',
          Category: 'Furniture',
          'Sub-Category': 'Chairs',
          'Product Name': "Global Deluxe High-Back Manager's Chair",
          Sales: 2573.82,
          Quantity: 9,
          Discount: 0,
          Profit: 746.4078,
        },
      ],
    },
    {
      id: 'people-1',
      name: 'People',
      totalRows: 4,
      columns: [
        { name: 'Regional Manager', type: 'string' },
        { name: 'Region', type: 'string' },
      ],
      rows: [
        { 'Regional Manager': 'Sadie Pawthorne', Region: 'West' },
        { 'Regional Manager': 'Chuck Magee', Region: 'East' },
        { 'Regional Manager': 'Roxanne Rodriguez', Region: 'Central' },
        { 'Regional Manager': 'Fred Suzuki', Region: 'South' },
      ],
    },
    {
      id: 'returns-2',
      name: 'Returns',
      totalRows: 6,
      columns: [
        { name: 'Order ID', type: 'string' },
        { name: 'Returned', type: 'string' },
      ],
      rows: [
        { 'Order ID': 'US-2023-100762', Returned: 'Yes' },
        { 'Order ID': 'US-2023-100867', Returned: 'Yes' },
        { 'Order ID': 'US-2023-102652', Returned: 'Yes' },
        { 'Order ID': 'US-2023-103373', Returned: 'Yes' },
        { 'Order ID': 'US-2023-103744', Returned: 'Yes' },
        { 'Order ID': 'US-2023-103940', Returned: 'Yes' },
      ],
    },
  ],
};

SAMPLE_SUPERSTORE_SOURCE.relationships = inferRelationships(
  SAMPLE_SUPERSTORE_SOURCE.sheets
);
