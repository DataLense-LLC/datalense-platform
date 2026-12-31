import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Download,
  Eraser,
  FilePlus2,
  FileSpreadsheet,
  Italic,
  LayoutDashboard,
  Plus,
  Upload,
  X,
} from 'lucide-react';
import { cellKey, colIndexToLetter, evaluateCellValue } from './formulas';
import { createBlankSheet, createBlankWorkbook, SAMPLE_WORKBOOK } from './sampleWorkbook';
import type { CellStyle, EditorSheet, TextAlign, WorkbookFile } from './types';
import {
  exportSheetToCsv,
  exportWorkbookToXlsx,
  importWorkbookFile,
  workbookToDataSource,
} from './xlsxIo';

const STORAGE_KEY = 'datalense_excel_workbook';

const BG_SWATCHES = ['#FFFFFF', '#E8F3EC', '#EBF3FC', '#FEF3C7', '#FEE2E2', '#F3F4F6'];
const TEXT_SWATCHES = ['#111827', '#14532D', '#1E3A8A', '#92400E', '#991B1B', '#6B7280'];

function loadSavedWorkbook(): WorkbookFile {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return SAMPLE_WORKBOOK;
    const parsed = JSON.parse(raw) as WorkbookFile;
    if (parsed && Array.isArray(parsed.sheets) && parsed.sheets.length > 0) {
      return parsed;
    }
  } catch {
    // ignore invalid storage payload
  }
  return SAMPLE_WORKBOOK;
}

export function ExcelEditorPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const formulaInputRef = useRef<HTMLInputElement | null>(null);

  const [workbook, setWorkbook] = useState<WorkbookFile>(loadSavedWorkbook);
  const [activeSheetId, setActiveSheetId] = useState<string>(
    () => loadSavedWorkbook().sheets[0].id
  );
  const [selectedCell, setSelectedCell] = useState<{ row: number; col: number }>({
    row: 0,
    col: 0,
  });
  const [editingCell, setEditingCell] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState('');
  const [renamingSheetId, setRenamingSheetId] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(workbook));
    } catch {
      // ignore quota errors
    }
  }, [workbook]);

  const activeSheet = useMemo<EditorSheet>(
    () => workbook.sheets.find((s) => s.id === activeSheetId) ?? workbook.sheets[0],
    [workbook.sheets, activeSheetId]
  );

  const activeKey = cellKey(selectedCell.row, selectedCell.col);
  const activeRawValue = activeSheet.cells[activeKey] ?? '';
  const activeStyle: CellStyle = activeSheet.styles[activeKey] ?? {};

  const evaluatedMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const k of Object.keys(activeSheet.cells)) {
      map[k] = evaluateCellValue(k, activeSheet.cells);
    }
    return map;
  }, [activeSheet.cells]);

  const columnStats = useMemo(() => {
    const colLetter = colIndexToLetter(selectedCell.col);
    const nums: number[] = [];
    for (let r = 1; r <= activeSheet.rows; r += 1) {
      const val = evaluatedMap[`${colLetter}${r}`];
      if (!val || val.startsWith('#')) continue;
      const n = Number(val.replace(/[$,\s]/g, ''));
      if (Number.isFinite(n)) nums.push(n);
    }
    if (nums.length === 0) return null;
    const sum = nums.reduce((a, b) => a + b, 0);
    return {
      count: nums.length,
      sum,
      avg: sum / nums.length,
    };
  }, [activeSheet.rows, evaluatedMap, selectedCell.col]);

  const flashNote = (msg: string) => {
    setStatusNote(msg);
    window.setTimeout(() => {
      setStatusNote((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  const updateActiveSheet = (updater: (sheet: EditorSheet) => EditorSheet) => {
    setWorkbook((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      sheets: prev.sheets.map((s) => (s.id === activeSheet.id ? updater(s) : s)),
    }));
  };

  const setCellValue = (key: string, value: string) => {
    updateActiveSheet((sheet) => {
      const nextCells = { ...sheet.cells };
      if (value === '') delete nextCells[key];
      else nextCells[key] = value;
      return { ...sheet, cells: nextCells };
    });
  };

  const commitInlineEdit = () => {
    if (!editingCell) return;
    setCellValue(editingCell, editingDraft);
    setEditingCell(null);
  };

  const startInlineEdit = (row: number, col: number, initialOverride?: string) => {
    const key = cellKey(row, col);
    setSelectedCell({ row, col });
    setEditingCell(key);
    setEditingDraft(
      initialOverride !== undefined ? initialOverride : activeSheet.cells[key] ?? ''
    );
  };

  const toggleStyle = (patch: Partial<CellStyle>) => {
    updateActiveSheet((sheet) => ({
      ...sheet,
      styles: {
        ...sheet.styles,
        [activeKey]: {
          ...(sheet.styles[activeKey] ?? {}),
          ...patch,
        },
      },
    }));
  };

  const handleMoveSelection = (dRow: number, dCol: number) => {
    setSelectedCell((prev) => ({
      row: Math.max(0, Math.min(activeSheet.rows - 1, prev.row + dRow)),
      col: Math.max(0, Math.min(activeSheet.cols - 1, prev.col + dCol)),
    }));
  };

  const handleGridKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (editingCell) return;
    const tag = (event.target as HTMLElement).tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      handleMoveSelection(1, 0);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      handleMoveSelection(-1, 0);
    } else if (event.key === 'ArrowRight' || event.key === 'Tab') {
      event.preventDefault();
      handleMoveSelection(0, 1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      handleMoveSelection(0, -1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      startInlineEdit(selectedCell.row, selectedCell.col);
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      setCellValue(activeKey, '');
    } else if (
      event.key.length === 1 &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      event.preventDefault();
      startInlineEdit(selectedCell.row, selectedCell.col, event.key);
    }
  };

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const imported = await importWorkbookFile(file);
      setWorkbook(imported);
      setActiveSheetId(imported.sheets[0].id);
      setSelectedCell({ row: 0, col: 0 });
      flashNote(`Opened ${imported.name}`);
    } catch {
      flashNote('Could not read the selected file.');
    }
  };

  const handleNewWorkbook = () => {
    const blank = createBlankWorkbook();
    setWorkbook(blank);
    setActiveSheetId(blank.sheets[0].id);
    setSelectedCell({ row: 0, col: 0 });
    flashNote('Created new workbook');
  };

  const handleAddSheet = () => {
    let idx = workbook.sheets.length + 1;
    let candidate = `Sheet${idx}`;
    const names = new Set(workbook.sheets.map((s) => s.name));
    while (names.has(candidate)) {
      idx += 1;
      candidate = `Sheet${idx}`;
    }
    const nextSheet = createBlankSheet(candidate);
    setWorkbook((prev) => ({
      ...prev,
      sheets: [...prev.sheets, nextSheet],
      updatedAt: new Date().toISOString(),
    }));
    setActiveSheetId(nextSheet.id);
    setSelectedCell({ row: 0, col: 0 });
  };

  const handleDeleteSheet = (sheetId: string) => {
    if (workbook.sheets.length <= 1) return;
    setWorkbook((prev) => {
      const next = prev.sheets.filter((s) => s.id !== sheetId);
      if (activeSheetId === sheetId) setActiveSheetId(next[0].id);
      return { ...prev, sheets: next, updatedAt: new Date().toISOString() };
    });
  };

  const handleSendToWorkspace = () => {
    const dataSource = workbookToDataSource(workbook);
    navigate('/workspace/home', { state: { dataSource } });
  };

  return (
    <div
      className="h-screen w-full flex flex-col bg-white overflow-hidden text-[#1F2937]"
      onKeyDown={handleGridKeyDown}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.xlsm,.csv"
        onChange={handleImportFile}
        className="hidden"
        aria-label="Open Excel or CSV file"
      />

      {/* Top Excel Green Header */}
      <header className="h-[46px] bg-[#217346] text-white px-4 flex items-center justify-between gap-4 flex-shrink-0 select-none">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2 hover:opacity-90 transition-opacity cursor-pointer flex-shrink-0"
          >
            <img
              src={`${import.meta.env.BASE_URL}logo-512.png`}
              alt="DataLense"
              className="w-6 h-6 object-contain brightness-125"
            />
            <span className="text-[15px] font-semibold">DataLense</span>
          </button>
          <span className="text-[10.5px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-white/15 flex-shrink-0 inline-flex items-center gap-1">
            <FileSpreadsheet className="w-3 h-3" />
            Excel Editor
          </span>
          <input
            type="text"
            value={workbook.name}
            onChange={(e) =>
              setWorkbook((prev) => ({ ...prev, name: e.target.value }))
            }
            aria-label="Workbook filename"
            className="bg-white/10 hover:bg-white/15 focus:bg-white focus:text-[#111827] text-white text-[13px] px-2 py-0.5 rounded-[3px] focus:outline-none w-[170px] sm:w-[210px] truncate"
          />
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button
            type="button"
            onClick={handleNewWorkbook}
            title="New workbook"
            className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-[12px] font-medium rounded-[3px] inline-flex items-center gap-1 cursor-pointer"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span className="hidden md:inline">New</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-[12px] font-medium rounded-[3px] inline-flex items-center gap-1 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Open</span>
          </button>
          <button
            type="button"
            onClick={() => {
              exportWorkbookToXlsx(workbook);
              flashNote('Exported .xlsx');
            }}
            className="px-2.5 py-1 bg-white text-[#217346] hover:bg-[#F3F4F6] text-[12px] font-semibold rounded-[3px] inline-flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>.xlsx</span>
          </button>
          <button
            type="button"
            onClick={() => {
              exportSheetToCsv(activeSheet, workbook.name);
              flashNote('Exported .csv');
            }}
            className="px-2.5 py-1 bg-white/15 hover:bg-white/25 text-[12px] font-medium rounded-[3px] cursor-pointer hidden sm:inline-flex"
          >
            .csv
          </button>
          <button
            type="button"
            onClick={handleSendToWorkspace}
            title="Open this workbook in DataLense Workspace to build charts and dashboards"
            className="px-2.5 py-1 bg-[#0F4C2B] hover:bg-[#0B3B21] text-[12px] font-medium rounded-[3px] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LayoutDashboard className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Send to Workspace</span>
          </button>
        </div>
      </header>

      {/* Formatting Toolbar */}
      <div className="h-[40px] bg-[#F8F9FA] border-b border-[#DCDCDC] px-3 flex items-center gap-2 overflow-x-auto flex-shrink-0 select-none">
        <button
          type="button"
          onClick={() => toggleStyle({ bold: !activeStyle.bold })}
          title="Bold"
          className={`p-1.5 rounded-[3px] cursor-pointer ${
            activeStyle.bold
              ? 'bg-[#D7EBDF] text-[#14532D]'
              : 'text-[#374151] hover:bg-[#EAECEF]'
          }`}
        >
          <Bold className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => toggleStyle({ italic: !activeStyle.italic })}
          title="Italic"
          className={`p-1.5 rounded-[3px] cursor-pointer ${
            activeStyle.italic
              ? 'bg-[#D7EBDF] text-[#14532D]'
              : 'text-[#374151] hover:bg-[#EAECEF]'
          }`}
        >
          <Italic className="w-3.5 h-3.5" />
        </button>

        <span className="h-4 w-px bg-[#D1D5DB] mx-0.5" />

        {(['left', 'center', 'right'] as TextAlign[]).map((align) => {
          const Icon =
            align === 'left' ? AlignLeft : align === 'center' ? AlignCenter : AlignRight;
          return (
            <button
              key={align}
              type="button"
              onClick={() => toggleStyle({ align })}
              title={`Align ${align}`}
              className={`p-1.5 rounded-[3px] cursor-pointer ${
                activeStyle.align === align
                  ? 'bg-[#D7EBDF] text-[#14532D]'
                  : 'text-[#374151] hover:bg-[#EAECEF]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
            </button>
          );
        })}

        <span className="h-4 w-px bg-[#D1D5DB] mx-0.5" />

        {/* Fill swatches */}
        <div className="flex items-center gap-1" title="Cell fill color">
          <span className="text-[10.5px] text-[#6B7280] mr-0.5">Fill</span>
          {BG_SWATCHES.map((color) => (
            <button
              key={color}
              type="button"
              onClick={() => toggleStyle({ bgColor: color })}
              className={`w-4 h-4 rounded-[2px] border cursor-pointer ${
                activeStyle.bgColor === color
                  ? 'border-[#217346] ring-1 ring-[#217346]'
                  : 'border-[#CBD5E1]'
              }`}
              style={{ backgroundColor: color }}
            />
          ))}
        </div>

        <span className="h-4 w-px bg-[#D1D5DB] mx-0.5" />

        {/* Text color swatches */}
        <div className="flex items-center gap-1" title="Text color">
          <span className="text-[10.5px] text-[#6B7280] mr-0.5">Text</span>
          {TEXT_SWATCHES.map((color) => (
            <button
              key={color}
              type="button"
              onClick={() => toggleStyle({ textColor: color })}
              className={`w-4 h-4 rounded-[2px] border cursor-pointer ${
                activeStyle.textColor === color
                  ? 'border-[#217346] ring-1 ring-[#217346]'
                  : 'border-[#CBD5E1]'
              }`}
              style={{ backgroundColor: color }}
            />
          ))}
        </div>

        <span className="h-4 w-px bg-[#D1D5DB] mx-0.5" />

        <button
          type="button"
          onClick={() => updateActiveSheet((s) => ({ ...s, rows: s.rows + 10 }))}
          className="px-2 py-1 text-[11.5px] text-[#374151] hover:bg-[#EAECEF] rounded-[3px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-3 h-3" />
          Row
        </button>
        <button
          type="button"
          onClick={() => updateActiveSheet((s) => ({ ...s, cols: s.cols + 3 }))}
          className="px-2 py-1 text-[11.5px] text-[#374151] hover:bg-[#EAECEF] rounded-[3px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-3 h-3" />
          Col
        </button>
        <button
          type="button"
          onClick={() => setCellValue(activeKey, '')}
          title="Clear selected cell"
          className="px-2 py-1 text-[11.5px] text-[#374151] hover:bg-[#EAECEF] rounded-[3px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
        >
          <Eraser className="w-3 h-3" />
          Clear
        </button>
      </div>

      {/* Formula Bar */}
      <div className="h-[32px] bg-white border-b border-[#D4D4D4] flex items-center flex-shrink-0">
        <div className="w-[68px] h-full border-r border-[#D4D4D4] flex items-center justify-center text-[12px] font-semibold text-[#374151] bg-[#FAFAFA] select-none">
          {activeKey}
        </div>
        <div className="w-[34px] h-full border-r border-[#E5E7EB] flex items-center justify-center text-[12.5px] italic font-serif text-[#6B7280] select-none">
          fx
        </div>
        <input
          ref={formulaInputRef}
          type="text"
          value={editingCell === activeKey ? editingDraft : activeRawValue}
          onChange={(e) => {
            const val = e.target.value;
            if (editingCell === activeKey) setEditingDraft(val);
            setCellValue(activeKey, val);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              setEditingCell(null);
              handleMoveSelection(1, 0);
              (e.target as HTMLInputElement).blur();
            }
          }}
          placeholder="Enter text, number, or formula (e.g. =SUM(C2:C6))"
          aria-label="Formula bar"
          className="flex-1 h-full px-3 text-[12.5px] font-mono text-[#111827] focus:outline-none"
        />
      </div>

      {/* Spreadsheet Grid */}
      <motion.div
        key={activeSheet.id}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="flex-1 overflow-auto bg-[#FFFFFF] relative focus:outline-none"
        tabIndex={0}
      >
        <table className="border-collapse table-fixed select-none min-w-max">
          <thead className="sticky top-0 z-20">
            <tr>
              <th className="w-[46px] h-[24px] bg-[#F1F3F5] border-r border-b border-[#CFD4DA] sticky left-0 z-30" />
              {Array.from({ length: activeSheet.cols }, (_, c) => {
                const isSelectedCol = selectedCell.col === c;
                return (
                  <th
                    key={c}
                    className={`w-[116px] h-[24px] text-[11.5px] font-medium border-r border-b border-[#CFD4DA] ${
                      isSelectedCol
                        ? 'bg-[#D7EBDF] text-[#14532D] font-semibold'
                        : 'bg-[#F1F3F5] text-[#4B5563]'
                    }`}
                  >
                    {colIndexToLetter(c)}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: activeSheet.rows }, (_, r) => {
              const isSelectedRow = selectedCell.row === r;
              return (
                <tr key={r}>
                  <td
                    className={`w-[46px] h-[25px] text-center text-[11px] border-r border-b border-[#CFD4DA] sticky left-0 z-10 ${
                      isSelectedRow
                        ? 'bg-[#D7EBDF] text-[#14532D] font-semibold'
                        : 'bg-[#F1F3F5] text-[#4B5563]'
                    }`}
                  >
                    {r + 1}
                  </td>
                  {Array.from({ length: activeSheet.cols }, (_, c) => {
                    const key = cellKey(r, c);
                    const isSelected =
                      selectedCell.row === r && selectedCell.col === c;
                    const isEditing = editingCell === key;
                    const style = activeSheet.styles[key] ?? {};
                    const displayValue = evaluatedMap[key] ?? '';

                    return (
                      <td
                        key={key}
                        onClick={() => {
                          if (editingCell && editingCell !== key) commitInlineEdit();
                          setSelectedCell({ row: r, col: c });
                        }}
                        onDoubleClick={() => startInlineEdit(r, c)}
                        className={`w-[116px] h-[25px] border-r border-b border-[#E2E6EA] p-0 relative ${
                          isSelected ? 'ring-2 ring-inset ring-[#217346] z-[5]' : ''
                        }`}
                        style={{
                          backgroundColor: style.bgColor || '#FFFFFF',
                          color: style.textColor || '#111827',
                        }}
                      >
                        {isEditing ? (
                          <input
                            type="text"
                            autoFocus
                            value={editingDraft}
                            onChange={(e) => setEditingDraft(e.target.value)}
                            onBlur={commitInlineEdit}
                            onKeyDown={(e) => {
                              e.stopPropagation();
                              if (e.key === 'Enter') {
                                commitInlineEdit();
                                handleMoveSelection(1, 0);
                              } else if (e.key === 'Tab') {
                                e.preventDefault();
                                commitInlineEdit();
                                handleMoveSelection(0, 1);
                              } else if (e.key === 'Escape') {
                                setEditingCell(null);
                              }
                            }}
                            className="w-full h-full px-1.5 text-[12.5px] bg-white text-[#111827] focus:outline-none"
                          />
                        ) : (
                          <div
                            className={`w-full h-full px-1.5 flex items-center text-[12.5px] truncate ${
                              style.bold ? 'font-semibold' : ''
                            } ${style.italic ? 'italic' : ''} ${
                              style.align === 'right'
                                ? 'justify-end'
                                : style.align === 'center'
                                  ? 'justify-center'
                                  : 'justify-start'
                            } ${
                              displayValue.startsWith('#') ? 'text-[#DC2626] font-medium' : ''
                            }`}
                          >
                            {displayValue}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </motion.div>

      {/* Bottom Sheet Tabs + Status Bar */}
      <footer className="h-[34px] bg-[#F1F3F5] border-t border-[#D4D4D4] flex items-center justify-between px-2 flex-shrink-0 select-none">
        <div className="flex items-stretch h-full overflow-x-auto">
          {workbook.sheets.map((sheet) => {
            const isActive = sheet.id === activeSheet.id;
            const isRenaming = renamingSheetId === sheet.id;
            return (
              <div
                key={sheet.id}
                onClick={() => {
                  commitInlineEdit();
                  setActiveSheetId(sheet.id);
                  setSelectedCell({ row: 0, col: 0 });
                }}
                onDoubleClick={() => setRenamingSheetId(sheet.id)}
                className={`group px-3 flex items-center gap-1.5 border-r border-[#D4D4D4] text-[12px] cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-white text-[#217346] font-semibold border-t-2 border-t-[#217346]'
                    : 'bg-[#F1F3F5] text-[#4B5563] hover:bg-[#E5E7EB]'
                }`}
              >
                {isRenaming ? (
                  <input
                    type="text"
                    autoFocus
                    defaultValue={sheet.name}
                    onBlur={(e) => {
                      const nextName = e.target.value.trim();
                      if (nextName) {
                        setWorkbook((prev) => ({
                          ...prev,
                          sheets: prev.sheets.map((s) =>
                            s.id === sheet.id ? { ...s, name: nextName } : s
                          ),
                        }));
                      }
                      setRenamingSheetId(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                      if (e.key === 'Escape') setRenamingSheetId(null);
                    }}
                    className="w-[88px] px-1 text-[12px] border border-[#217346] rounded focus:outline-none"
                  />
                ) : (
                  <span>{sheet.name}</span>
                )}
                {workbook.sheets.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteSheet(sheet.id);
                    }}
                    title={`Delete ${sheet.name}`}
                    className="opacity-0 group-hover:opacity-100 text-[#9CA3AF] hover:text-[#DC2626] p-0.5 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}
          <button
            type="button"
            onClick={handleAddSheet}
            title="Add sheet"
            className="px-2.5 flex items-center justify-center text-[#4B5563] hover:bg-[#E5E7EB] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-4 text-[11px] text-[#4B5563] pr-2 tabular-nums">
          {columnStats && (
            <>
              <span>COUNT: {columnStats.count}</span>
              <span>SUM: {Math.round(columnStats.sum * 100) / 100}</span>
              <span>AVG: {Math.round(columnStats.avg * 100) / 100}</span>
            </>
          )}
          <span className="text-[#14532D] font-medium">
            {statusNote ?? 'Saved in browser'}
          </span>
        </div>
      </footer>
    </div>
  );
}
