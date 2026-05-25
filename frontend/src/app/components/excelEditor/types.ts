export type TextAlign = 'left' | 'center' | 'right';

export interface CellStyle {
  bold?: boolean;
  italic?: boolean;
  align?: TextAlign;
  bgColor?: string;
  textColor?: string;
}

export interface EditorSheet {
  id: string;
  name: string;
  rows: number;
  cols: number;
  cells: Record<string, string>;
  styles: Record<string, CellStyle>;
}

export interface WorkbookFile {
  id: string;
  name: string;
  sheets: EditorSheet[];
  updatedAt: string;
}
