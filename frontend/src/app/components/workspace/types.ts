export type ConnectorCategory = 'search' | 'file' | 'server';

export type ColumnDataType = 'number' | 'string' | 'date';

export type JoinOperator = '=' | '!=' | '<' | '<=' | '>' | '>=';

export interface ConnectorOption {
  id: string;
  label: string;
  category: ConnectorCategory;
  defaultSourceName?: string;
  sourceType?: string;
  hasMore?: boolean;
  acceptsUpload?: boolean;
}

export interface ColumnSchema {
  name: string;
  type: ColumnDataType;
}

export type CellValue = string | number | boolean | null;

export interface SheetItem {
  id: string;
  name: string;
  columns?: ColumnSchema[];
  rows?: Record<string, CellValue>[];
  totalRows?: number;
}

export interface RelationshipCondition {
  id: string;
  leftField: string;
  operator: JoinOperator;
  rightField: string;
}

export interface TableRelationship {
  id: string;
  leftTableId: string;
  rightTableId: string;
  conditions: RelationshipCondition[];
  cardinality: 'Many' | 'One';
  referentialIntegrity: 'Some' | 'All';
}

export interface DataSourceConfig {
  name: string;
  connectorLabel: string;
  sheets: SheetItem[];
  autoLoadModel?: boolean;
  relationships?: TableRelationship[];
}

export interface WorkspaceTab {
  id: string;
  label: string;
  kind: 'data-source' | 'sheet' | 'dashboard' | 'story';
}
