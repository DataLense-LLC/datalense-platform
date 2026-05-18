import JSZip from 'jszip';
import type { SavedDashboardPayload } from '../workspace/dashboard/types';
import { parseWorksheetState, reconstructDataSource } from './dashboardApi';

export type ExportFormat = 'tableau' | 'powerbi' | 'jupyter';

function slugifyFileName(title: string): string {
  const cleaned = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || 'datalense_dashboard';
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeMString(value: string): string {
  return value.replace(/"/g, '""');
}

function triggerDownloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function triggerDownload(content: string, fileName: string, mimeType: string): void {
  triggerDownloadBlob(new Blob([content], { type: mimeType }), fileName);
}

// Power BI Desktop requires UTF-16LE (no BOM) for JSON/Version parts inside .pbit
function toUtf16LeBytes(text: string): Uint8Array {
  const buffer = new ArrayBuffer(text.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < text.length; i += 1) {
    view.setUint16(i * 2, text.charCodeAt(i), true);
  }
  return new Uint8Array(buffer);
}

function mapTmslType(colType: string): string {
  if (colType === 'number') return 'double';
  if (colType === 'date') return 'dateTime';
  if (colType === 'boolean') return 'boolean';
  return 'string';
}

function mapPowerBiVisualType(chartKind?: string): string {
  switch (chartKind) {
    case 'vertical-bars':
      return 'clusteredColumnChart';
    case 'line':
      return 'lineChart';
    case 'area':
      return 'areaChart';
    case 'pie':
      return 'pieChart';
    case 'scatter':
      return 'scatterChart';
    case 'text-table':
    case 'highlight-table':
      return 'tableEx';
    default:
      return 'clusteredBarChart';
  }
}

function buildVisualContainer(opts: {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  z: number;
  visualType: string;
  tableName: string;
  categoryCol?: string;
  valueCol?: string;
  title: string;
}) {
  const alias = 't';
  const select: Array<Record<string, unknown>> = [];
  const projections: Record<string, Array<{ queryRef: string; active?: boolean }>> = {};

  if (opts.categoryCol) {
    const ref = `${opts.tableName}.${opts.categoryCol}`;
    if (opts.visualType === 'tableEx') {
      projections.Values = projections.Values ?? [];
      projections.Values.push({ queryRef: ref });
    } else {
      projections.Category = [{ queryRef: ref, active: true }];
    }
    select.push({
      Column: {
        Expression: { SourceRef: { Source: alias } },
        Property: opts.categoryCol,
      },
      Name: ref,
    });
  }

  if (opts.valueCol) {
    const ref = `Sum(${opts.tableName}.${opts.valueCol})`;
    if (opts.visualType === 'tableEx') {
      projections.Values = projections.Values ?? [];
      projections.Values.push({ queryRef: ref });
    } else if (opts.visualType === 'card') {
      projections.Values = [{ queryRef: ref }];
    } else {
      projections.Y = [{ queryRef: ref }];
    }
    select.push({
      Aggregation: {
        Expression: {
          Column: {
            Expression: { SourceRef: { Source: alias } },
            Property: opts.valueCol,
          },
        },
        Function: 0,
      },
      Name: ref,
    });
  }

  const singleVisual = {
    visualType: opts.visualType,
    projections,
    prototypeQuery: {
      Version: 2,
      From: [{ Name: alias, Entity: opts.tableName, Type: 0 }],
      Select: select,
    },
    drillFilterOtherVisuals: true,
    objects: {},
    vcObjects: {
      title: [
        {
          properties: {
            show: { expr: { Literal: { Value: 'true' } } },
            text: { expr: { Literal: { Value: `'${opts.title.replace(/'/g, "''")}'` } } },
          },
        },
      ],
    },
  };

  return {
    x: opts.x,
    y: opts.y,
    z: opts.z,
    width: opts.width,
    height: opts.height,
    config: JSON.stringify({
      name: opts.id,
      layouts: [
        {
          id: 0,
          position: {
            x: opts.x,
            y: opts.y,
            z: opts.z,
            width: opts.width,
            height: opts.height,
          },
        },
      ],
      singleVisual,
    }),
    filters: '[]',
    query: '',
    dataTransforms: '',
  };
}

function getExportContext(dashboard: SavedDashboardPayload) {
  const dataSource = reconstructDataSource(
    dashboard.datasetJson,
    dashboard.dataSourceName
  );
  const worksheet = parseWorksheetState(dashboard);
  const primarySheet =
    (worksheet &&
      dataSource.sheets.find((s) => worksheet.droppedTableIds.includes(s.id))) ||
    dataSource.sheets[0];
  const columns = primarySheet?.columns ?? [];
  const rows = (primarySheet?.rows ?? []).slice(0, 300);

  let parsedConfig: Record<string, unknown> = {};
  try {
    parsedConfig = JSON.parse(dashboard.visualConfigJson || '{}') as Record<string, unknown>;
  } catch {
    parsedConfig = {};
  }

  let insights: Array<{ id?: number; text?: string; sentiment?: string }> = [];
  try {
    const parsed = JSON.parse(dashboard.insightsJson || '[]');
    if (Array.isArray(parsed)) insights = parsed;
  } catch {
    insights = [];
  }

  return { dataSource, worksheet, primarySheet, columns, rows, parsedConfig, insights };
}

function mapTableauType(colType: string): string {
  if (colType === 'number') return 'real';
  if (colType === 'date') return 'date';
  if (colType === 'boolean') return 'boolean';
  return 'string';
}

function mapPowerBiType(colType: string): string {
  if (colType === 'number') return 'type number';
  if (colType === 'date') return 'type date';
  if (colType === 'boolean') return 'type logical';
  return 'type text';
}

export function exportToTableau(dashboard: SavedDashboardPayload): string {
  const { dataSource, worksheet, primarySheet, columns, parsedConfig } =
    getExportContext(dashboard);
  const dsName = `federated.${slugifyFileName(dataSource.name)}`;
  const sheetName = worksheet?.sheetLabel || dashboard.title || 'Sheet 1';
  const safeSheet = escapeXml(sheetName);
  const safeTitle = escapeXml(dashboard.title);
  const tableName = escapeXml(primarySheet?.name || 'Sheet1');

  const colsXml = columns
    .map((col) => {
      const role = col.type === 'number' ? 'measure' : 'dimension';
      const datatype = mapTableauType(col.type);
      return `        <column caption="${escapeXml(col.name)}" datatype="${datatype}" name="[${escapeXml(col.name)}]" role="${role}" type="${role === 'measure' ? 'quantitative' : 'nominal'}" />`;
    })
    .join('\n');

  const rowRefs = worksheet?.rowPills?.length
    ? worksheet.rowPills.map((p) => `[${dsName}].[${p.name}]`).join(' * ')
    : `[${dsName}].[${columns.find((c) => c.type === 'string')?.name ?? 'Category'}]`;

  const colRefs = worksheet?.columnPills?.length
    ? worksheet.columnPills
        .map((p) =>
          p.role === 'measure'
            ? `[${dsName}].[sum:${p.name}:qk]`
            : `[${dsName}].[${p.name}]`
        )
        .join(' * ')
    : `[${dsName}].[sum:${columns.find((c) => c.type === 'number')?.name ?? 'Sales'}:qk]`;

  const markClass =
    worksheet?.chartKind === 'line'
      ? 'Line'
      : worksheet?.chartKind === 'area'
        ? 'Area'
        : worksheet?.chartKind === 'pie'
          ? 'Pie'
          : worksheet?.chartKind === 'scatter'
            ? 'Circle'
            : worksheet?.chartKind === 'text-table' || worksheet?.chartKind === 'highlight-table'
              ? 'Text'
              : 'Bar';

  const twb = `<?xml version="1.0" encoding="utf-8"?>
<workbook source-platform="win" version="18.1" xmlns:user="http://www.tableausoftware.com/xml/user">
  <preferences>
    <preference name="ui.encoding.shelf.height" value="24" />
  </preferences>
  <!-- Exported from DataLense: ${safeTitle} -->
  <datasources>
    <datasource caption="${escapeXml(dataSource.name)}" inline="true" name="${dsName}" version="18.1">
      <connection class="federated">
        <named-connections>
          <named-connection caption="${escapeXml(dataSource.name)}" name="textscan.datalense">
            <connection class="textscan" directory="." filename="${escapeXml(dataSource.name)}.csv" separator="," />
          </named-connection>
        </named-connections>
        <relation connection="textscan.datalense" name="${tableName}" table="[${tableName}#csv]" type="table" />
      </connection>
      <column-instance column="[__dummy__]" derivation="None" name="[none:__dummy__:nk]" pivot="key" type="nominal" />
${colsXml}
    </datasource>
  </datasources>
  <worksheets>
    <worksheet name="${safeSheet}">
      <table>
        <view>
          <datasources>
            <datasource caption="${escapeXml(dataSource.name)}" name="${dsName}" />
          </datasources>
          <aggregation value="true" />
        </view>
        <panes>
          <pane>
            <view>
              <breakdown value="auto" />
            </view>
            <mark class="${markClass}" />
          </pane>
        </panes>
        <rows>${escapeXml(rowRefs)}</rows>
        <cols>${escapeXml(colRefs)}</cols>
      </table>
    </worksheet>
  </worksheets>
  <dashboards>
    <dashboard name="${safeTitle}">
      <style />
      <size maxheight="800" maxwidth="1200" minheight="600" minwidth="800" />
      <zones>
        <zone h="100000" id="1" name="${safeSheet}" w="100000" x="0" y="0" />
      </zones>
      <!-- Filters snapshot: ${escapeXml(JSON.stringify(parsedConfig))} -->
    </dashboard>
  </dashboards>
</workbook>
`;

  const fileName = `${slugifyFileName(dashboard.title)}.twb`;
  triggerDownload(twb, fileName, 'application/xml;charset=utf-8');
  return fileName;
}

export async function exportToPowerBi(
  dashboard: SavedDashboardPayload
): Promise<string> {
  const { dataSource, worksheet, primarySheet, columns, rows } =
    getExportContext(dashboard);

  const tableName = (primarySheet?.name || 'DataLenseTable').replace(/[^\w\s-]/g, '').trim() || 'DataLenseTable';
  const safeColumns =
    columns.length > 0 ? columns : [{ name: 'Category', type: 'string' as const }];
  const columnNames = safeColumns.map((c) => c.name);
  const typePairs = safeColumns
    .map((c) => `{"${escapeMString(c.name)}", ${mapPowerBiType(c.type)}}`)
    .join(', ');

  const sampleRows = rows.slice(0, 150).map((row) => {
    const cells = columnNames.map((name) => {
      const val = row[name];
      if (val === null || val === undefined) return 'null';
      if (typeof val === 'number') return Number.isFinite(val) ? String(val) : 'null';
      if (typeof val === 'boolean') return val ? 'true' : 'false';
      return `"${escapeMString(String(val))}"`;
    });
    return `{${cells.join(', ')}}`;
  });

  const mExpression = [
    'let',
    `    Source = #table({${columnNames.map((n) => `"${escapeMString(n)}"`).join(', ')}}, {`,
    sampleRows.length > 0 ? sampleRows.map((r) => `        ${r}`).join(',\n') : '',
    '    }),',
    `    TypedTable = Table.TransformColumnTypes(Source, {${typePairs}})`,
    'in',
    '    TypedTable',
  ];

  const measureColumns = safeColumns.filter((c) => c.type === 'number');
  const measures: Array<Record<string, unknown>> = measureColumns.map((col) => ({
    name: `Total ${col.name}`,
    expression: `SUM('${tableName}'[${col.name}])`,
    formatString: col.name.toLowerCase().includes('sales') || col.name.toLowerCase().includes('profit')
      ? '$#,0.00'
      : '#,0.##',
  }));

  if (
    measureColumns.some((c) => c.name.toLowerCase() === 'profit') &&
    measureColumns.some((c) => c.name.toLowerCase() === 'sales')
  ) {
    measures.push({
      name: 'Profit Ratio',
      expression: `DIVIDE(SUM('${tableName}'[Profit]), SUM('${tableName}'[Sales]), 0)`,
      formatString: '0.0%',
    });
  }

  const dataModelSchema = {
    name: slugifyFileName(dashboard.title),
    compatibilityLevel: 1550,
    model: {
      culture: 'en-US',
      dataAccessOptions: {
        legacyRedirects: true,
        returnErrorValuesAsNull: true,
      },
      defaultPowerBIDataSourceVersion: 'powerBI_V3',
      sourceQueryCulture: 'en-US',
      tables: [
        {
          name: tableName,
          columns: safeColumns.map((col) => ({
            name: col.name,
            dataType: mapTmslType(col.type),
            sourceColumn: col.name,
            summarizeBy: col.type === 'number' ? 'sum' : 'none',
          })),
          measures,
          partitions: [
            {
              name: `${tableName}-partition`,
              mode: 'import',
              source: {
                type: 'm',
                expression: mExpression,
              },
            },
          ],
        },
      ],
      annotations: [
        { name: 'PBIDesktopVersion', value: '2.126.927.0 (24.02)' },
        { name: 'DataLenseSource', value: dataSource.name },
      ],
    },
  };

  const defaultDim =
    worksheet?.rowPills.find((p) => p.role === 'dimension')?.name ??
    worksheet?.columnPills.find((p) => p.role === 'dimension')?.name ??
    safeColumns.find((c) => c.type === 'string')?.name ??
    safeColumns[0].name;

  const defaultMeasure =
    worksheet?.columnPills.find((p) => p.role === 'measure')?.name ??
    worksheet?.rowPills.find((p) => p.role === 'measure')?.name ??
    measureColumns[0]?.name ??
    safeColumns[0].name;

  const visualContainers = worksheet
    ? [
        buildVisualContainer({
          id: 'datalense-ws-visual',
          x: 24,
          y: 24,
          width: 1232,
          height: 672,
          z: 0,
          visualType: mapPowerBiVisualType(worksheet.chartKind),
          tableName,
          categoryCol: defaultDim,
          valueCol: defaultMeasure,
          title: worksheet.sheetLabel,
        }),
      ]
    : [
        buildVisualContainer({
          id: 'kpi-sales',
          x: 24,
          y: 24,
          width: 392,
          height: 150,
          z: 0,
          visualType: 'card',
          tableName,
          valueCol:
            safeColumns.find((c) => c.name.toLowerCase() === 'sales')?.name ??
            defaultMeasure,
          title: 'Total Sales',
        }),
        buildVisualContainer({
          id: 'kpi-profit',
          x: 444,
          y: 24,
          width: 392,
          height: 150,
          z: 1,
          visualType: 'card',
          tableName,
          valueCol:
            safeColumns.find((c) => c.name.toLowerCase() === 'profit')?.name ??
            defaultMeasure,
          title: 'Total Profit',
        }),
        buildVisualContainer({
          id: 'kpi-qty',
          x: 864,
          y: 24,
          width: 392,
          height: 150,
          z: 2,
          visualType: 'card',
          tableName,
          valueCol:
            safeColumns.find((c) => c.name.toLowerCase() === 'quantity')?.name ??
            defaultMeasure,
          title: 'Total Quantity',
        }),
        buildVisualContainer({
          id: 'region-bar',
          x: 24,
          y: 198,
          width: 604,
          height: 498,
          z: 3,
          visualType: 'clusteredBarChart',
          tableName,
          categoryCol:
            safeColumns.find((c) => c.name.toLowerCase() === 'region')?.name ??
            defaultDim,
          valueCol:
            safeColumns.find((c) => c.name.toLowerCase() === 'sales')?.name ??
            defaultMeasure,
          title: `${dashboard.title} — Sales by Region`,
        }),
        buildVisualContainer({
          id: 'subcat-bar',
          x: 652,
          y: 198,
          width: 604,
          height: 498,
          z: 4,
          visualType: 'clusteredColumnChart',
          tableName,
          categoryCol:
            safeColumns.find((c) => c.name.toLowerCase() === 'sub-category')?.name ??
            defaultDim,
          valueCol:
            safeColumns.find((c) => c.name.toLowerCase() === 'sales')?.name ??
            defaultMeasure,
          title: `${dashboard.title} — Sales by Sub-Category`,
        }),
      ];

  const reportLayout = {
    id: 0,
    resourcePackages: [],
    sections: [
      {
        id: 0,
        name: 'ReportSection1',
        displayName: dashboard.title.slice(0, 60) || 'DataLense Report',
        filters: '[]',
        ordinal: 0,
        visualContainers,
        config: '{}',
        displayOption: 1,
        width: 1280,
        height: 720,
      },
    ],
    config: JSON.stringify({
      version: '5.51',
      themeCollection: {},
      activeSectionIndex: 0,
      defaultDrillFilterOtherVisuals: true,
    }),
    layoutOptimization: 0,
  };

  const contentTypesXml = `<?xml version="1.0" encoding="utf-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="json" ContentType="" />
  <Override PartName="/Version" ContentType="" />
  <Override PartName="/DataModelSchema" ContentType="" />
  <Override PartName="/Settings" ContentType="application/json" />
  <Override PartName="/Metadata" ContentType="application/json" />
  <Override PartName="/Report/Layout" ContentType="" />
</Types>`;

  const settingsJson = {
    Version: 4,
    ReportSettings: {},
    QueriesSettings: {
      TypeDetectionEnabled: true,
      RelationshipImportEnabled: true,
      RunBackgroundAnalysis: true,
      Version: '2.126.0.0',
    },
  };

  const metadataJson = {
    Version: 5,
    AutoCreatedRelationships: [],
    FileDescription: `Exported from DataLense (${dashboard.title})`,
    CreatedFrom: 'Cloud',
    CreatedFromRelease: '2024.02',
  };

  const zip = new JSZip();
  zip.file('[Content_Types].xml', contentTypesXml);
  zip.file('Version', toUtf16LeBytes('1.28'));
  zip.file('Settings', toUtf16LeBytes(JSON.stringify(settingsJson)));
  zip.file('Metadata', toUtf16LeBytes(JSON.stringify(metadataJson)));
  zip.file('DataModelSchema', toUtf16LeBytes(JSON.stringify(dataModelSchema)));
  zip.file('Report/Layout', toUtf16LeBytes(JSON.stringify(reportLayout)));

  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  const fileName = `${slugifyFileName(dashboard.title)}.pbit`;
  triggerDownloadBlob(blob, fileName);
  return fileName;
}

export function exportToJupyter(dashboard: SavedDashboardPayload): string {
  const { dataSource, worksheet, primarySheet, columns, rows, parsedConfig, insights } =
    getExportContext(dashboard);

  const embeddedRowsJson = JSON.stringify(rows.slice(0, 200));
  const safeJsonLiteral = embeddedRowsJson.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

  const dimName =
    worksheet?.rowPills.find((p) => p.role === 'dimension')?.name ??
    worksheet?.columnPills.find((p) => p.role === 'dimension')?.name ??
    columns.find((c) => c.type === 'string')?.name ??
    columns[0]?.name ??
    'Category';

  const measureName =
    worksheet?.columnPills.find((p) => p.role === 'measure')?.name ??
    worksheet?.rowPills.find((p) => p.role === 'measure')?.name ??
    columns.find((c) => c.type === 'number')?.name ??
    columns[0]?.name ??
    'Sales';

  const chartKind = worksheet?.chartKind ?? 'horizontal-bars';

  const plotCodeLines: string[] = worksheet
    ? [
        `dim_col = ${JSON.stringify(dimName)}\n`,
        `val_col = ${JSON.stringify(measureName)}\n`,
        `grouped = df.groupby(dim_col, dropna=False)[val_col].sum()`,
        worksheet.sortMode === 'asc'
          ? '.sort_values(ascending=True)\n'
          : worksheet.sortMode === 'desc'
            ? '.sort_values(ascending=False)\n'
            : '.sort_index()\n',
        'plt.figure(figsize=(10, 5))\n',
        chartKind === 'vertical-bars'
          ? 'grouped.plot(kind="bar", color="#4E79A7")\n'
          : chartKind === 'line'
            ? 'grouped.plot(kind="line", marker="o", color="#4E79A7")\n'
            : chartKind === 'area'
              ? 'grouped.plot(kind="area", alpha=0.35, color="#4E79A7")\n'
              : chartKind === 'pie'
                ? 'grouped.plot(kind="pie", autopct="%1.1f%%")\n'
                : chartKind === 'scatter'
                  ? `plt.scatter(df.index, df[val_col], color="#4E79A7", alpha=0.75)\n`
                  : 'grouped.plot(kind="barh", color="#4E79A7")\n',
        `plt.title(${JSON.stringify(`${worksheet.sheetLabel} — ${measureName} by ${dimName}`)})\n`,
        'plt.tight_layout()\n',
        'plt.show()',
      ]
    : [
        'print("=== KPI Summary ===")\n',
        'if "Sales" in df.columns:\n',
        '    print(f"Total Sales: ${df[\'Sales\'].sum():,.2f}")\n',
        'if "Profit" in df.columns and "Sales" in df.columns:\n',
        '    ratio = df["Profit"].sum() / max(df["Sales"].sum(), 1)\n',
        '    print(f"Profit Ratio: {ratio:.1%}")\n',
        '\n',
        'if "Category" in df.columns and "Sales" in df.columns:\n',
        '    plt.figure(figsize=(9, 4.5))\n',
        '    df.groupby("Category")["Sales"].sum().sort_values().plot(kind="barh", color="#2D5E7D")\n',
        `    plt.title(${JSON.stringify(`${dashboard.title} — Sales by Category`)})\n`,
        '    plt.tight_layout()\n',
        '    plt.show()\n',
        '\n',
        'if "Discount" in df.columns and "Sales" in df.columns and "Sub-Category" in df.columns:\n',
        '    agg = df.groupby("Sub-Category")[["Sales", "Discount"]].agg({"Sales": "sum", "Discount": "mean"})\n',
        '    plt.figure(figsize=(9, 4.5))\n',
        '    plt.scatter(agg["Discount"] * 100, agg["Sales"], s=140, color="#2D5E7D", alpha=0.8)\n',
        '    for label, row in agg.iterrows():\n',
        '        plt.annotate(label, (row["Discount"] * 100, row["Sales"]), fontsize=8)\n',
        '    plt.xlabel("Discount (%)")\n',
        '    plt.ylabel("Sales")\n',
        '    plt.title("Sales vs Discount by Sub-Category")\n',
        '    plt.tight_layout()\n',
        '    plt.show()',
      ];

  const markdownLines = [
    `# ${dashboard.title}\n`,
    '\n',
    `- **Data Source:** \`${dataSource.name}\` (Sheet: \`${primarySheet?.name ?? 'Sheet1'}\`)\n`,
    `- **Exported from:** DataLense\n`,
    `- **Type:** ${worksheet ? `Worksheet (${chartKind})` : 'Dashboard'}\n`,
    ...(insights.length > 0
      ? ['\n## Insights & Annotations\n', ...insights.map((i) => `- **${i.sentiment ?? 'note'}:** ${i.text ?? ''}\n`)]
      : []),
    `\n> Saved config: \`${JSON.stringify(parsedConfig)}\``,
  ];

  const notebook = {
    nbformat: 4,
    nbformat_minor: 5,
    metadata: {
      kernelspec: {
        display_name: 'Python 3',
        language: 'python',
        name: 'python3',
      },
      language_info: {
        name: 'python',
        version: '3.11',
      },
    },
    cells: [
      {
        cell_type: 'markdown',
        metadata: {},
        source: markdownLines,
      },
      {
        cell_type: 'code',
        execution_count: null,
        metadata: {},
        outputs: [],
        source: [
          'import json\n',
          'import pandas as pd\n',
          'import matplotlib.pyplot as plt\n',
          '\n',
          `raw_json = '${safeJsonLiteral}'\n`,
          'df = pd.DataFrame(json.loads(raw_json))\n',
          'print(f"Loaded {len(df)} rows and {len(df.columns)} columns")\n',
          'df.head()',
        ],
      },
      {
        cell_type: 'code',
        execution_count: null,
        metadata: {},
        outputs: [],
        source: [
          'df.info()\n',
          'df.describe(include="all").T.head(15)',
        ],
      },
      {
        cell_type: 'code',
        execution_count: null,
        metadata: {},
        outputs: [],
        source: plotCodeLines,
      },
    ],
  };

  const fileName = `${slugifyFileName(dashboard.title)}.ipynb`;
  triggerDownload(
    JSON.stringify(notebook, null, 2),
    fileName,
    'application/x-ipynb+json;charset=utf-8'
  );
  return fileName;
}

export async function exportDashboard(
  dashboard: SavedDashboardPayload,
  format: ExportFormat
): Promise<string> {
  if (format === 'tableau') return exportToTableau(dashboard);
  if (format === 'powerbi') return exportToPowerBi(dashboard);
  return exportToJupyter(dashboard);
}
