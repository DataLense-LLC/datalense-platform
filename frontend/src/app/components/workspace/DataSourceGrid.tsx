import { useState } from 'react';
import {
  ArrowRight,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  PlusCircle,
  Settings,
  Trash2,
} from 'lucide-react';
import type {
  ColumnDataType,
  JoinOperator,
  SheetItem,
  TableRelationship,
} from './types';

const OPERATORS: JoinOperator[] = ['=', '!=', '<', '<=', '>', '>='];

function DataTypeBadge({ type }: { type: ColumnDataType }) {
  if (type === 'number') {
    return (
      <span className="text-[12px] font-semibold text-[#2E7D9B] leading-none select-none">
        #
      </span>
    );
  }
  if (type === 'date') {
    return <Calendar className="w-3 h-3 text-[#2E7D9B] flex-shrink-0" />;
  }
  return (
    <span className="text-[11px] font-semibold text-[#2E7D9B] leading-none select-none">
      Abc
    </span>
  );
}

interface DataSourceGridProps {
  droppedTables: SheetItem[];
  relationships: TableRelationship[];
  selectedTable: SheetItem;
  selectedRelationshipId: string | null;
  onSelectRelationship: (relId: string) => void;
  onUpdateRelationship: (rel: TableRelationship) => void;
}

export function DataSourceGrid({
  droppedTables,
  relationships,
  selectedTable,
  selectedRelationshipId,
  onSelectRelationship,
  onUpdateRelationship,
}: DataSourceGridProps) {
  const [rowLimit, setRowLimit] = useState(100);
  const [isGridExpanded, setIsGridExpanded] = useState(true);
  const [isRelPanelOpen, setIsRelPanelOpen] = useState(true);
  const [perfOpen, setPerfOpen] = useState(false);

  const activeRel =
    relationships.find((rel) => rel.id === selectedRelationshipId) ??
    relationships[relationships.length - 1] ??
    null;

  const leftTable = activeRel
    ? droppedTables.find((t) => t.id === activeRel.leftTableId) ?? droppedTables[0]
    : selectedTable;

  const rightTable = activeRel
    ? droppedTables.find((t) => t.id === activeRel.rightTableId) ?? null
    : null;

  const columns = selectedTable.columns ?? [];
  const allRows = selectedTable.rows ?? [];
  const clampedLimit = Math.max(1, Number.isFinite(rowLimit) ? rowLimit : 100);
  const visibleRows = allRows.slice(0, clampedLimit);

  const handleConditionChange = (
    conditionId: string,
    patch: Partial<{ leftField: string; operator: JoinOperator; rightField: string }>
  ) => {
    if (!activeRel) return;
    onUpdateRelationship({
      ...activeRel,
      conditions: activeRel.conditions.map((cond) =>
        cond.id === conditionId ? { ...cond, ...patch } : cond
      ),
    });
  };

  const handleAddCondition = () => {
    if (!activeRel || !leftTable || !rightTable) return;
    const leftField = leftTable.columns?.[0]?.name ?? '';
    const rightField = rightTable.columns?.[0]?.name ?? '';
    onUpdateRelationship({
      ...activeRel,
      conditions: [
        ...activeRel.conditions,
        {
          id: `cond-${Date.now()}`,
          leftField,
          operator: '=',
          rightField,
        },
      ],
    });
  };

  const handleRemoveCondition = (conditionId: string) => {
    if (!activeRel || activeRel.conditions.length <= 1) return;
    onUpdateRelationship({
      ...activeRel,
      conditions: activeRel.conditions.filter((cond) => cond.id !== conditionId),
    });
  };

  return (
    <section className="flex flex-col border-t border-[#D4D4D4] bg-white h-[44%] min-h-[240px] flex-shrink-0">
      {/* Sub-toolbar */}
      <div className="h-[38px] px-3 bg-[#FCFCFC] border-b border-[#E5E7EB] flex items-center justify-between gap-4 flex-shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {relationships.length > 0 && activeRel ? (
            <div className="relative">
              <select
                value={activeRel.id}
                onChange={(e) => onSelectRelationship(e.target.value)}
                aria-label="Select relationship"
                className="appearance-none bg-white border border-[#C9CED4] rounded-[2px] pl-2.5 pr-8 py-1 text-[12.5px] font-normal text-[#222222] hover:border-[#8C96A3] focus:outline-none focus:border-[#4A8FE0] cursor-pointer min-w-[165px]"
              >
                {relationships.map((rel) => {
                  const lt = droppedTables.find((t) => t.id === rel.leftTableId);
                  const rt = droppedTables.find((t) => t.id === rel.rightTableId);
                  return (
                    <option key={rel.id} value={rel.id}>
                      {lt?.name ?? 'Table'} — {rt?.name ?? 'Table'}
                    </option>
                  );
                })}
              </select>
              <ChevronDown className="w-3 h-3 text-[#374151] pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
            </div>
          ) : (
            <span className="text-[12.5px] font-medium text-[#374151] px-1">
              {selectedTable.name}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5 flex-shrink-0">
          <div className="flex items-center gap-1.5">
            <div className="flex items-center border border-[#C9CED4] rounded-[2px] bg-white overflow-hidden">
              <input
                type="number"
                min={1}
                max={1000}
                value={rowLimit}
                onChange={(e) => setRowLimit(Number(e.target.value) || 100)}
                aria-label="Row preview limit"
                className="w-[54px] px-1.5 py-0.5 text-[12px] text-[#222222] text-left focus:outline-none"
              />
              <span className="px-1 text-[#6B7280] border-l border-[#E5E7EB]">
                <ArrowRight className="w-3 h-3" />
              </span>
            </div>
            <span className="text-[12px] text-[#4B5563]">rows</span>
          </div>

          <button
            type="button"
            title="Preview settings"
            className="p-1 text-[#6B7280] hover:text-[#111827] hover:bg-[#EFEFEF] rounded-[2px] transition-colors cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setIsGridExpanded((prev) => !prev)}
            title={isGridExpanded ? 'Collapse preview' : 'Expand preview'}
            className="p-1 text-[#6B7280] hover:text-[#111827] hover:bg-[#EFEFEF] rounded-[2px] transition-colors cursor-pointer"
          >
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${
                isGridExpanded ? '' : 'rotate-180'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Split Body */}
      {isGridExpanded && (
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Relationship Editor Pane */}
          {isRelPanelOpen ? (
            <div className="w-[38%] min-w-[290px] max-w-[410px] border-r border-[#DCDCDC] bg-white flex flex-col overflow-y-auto px-4 py-3 relative flex-shrink-0">
              <button
                type="button"
                onClick={() => setIsRelPanelOpen(false)}
                title="Collapse relationship panel"
                className="absolute right-2.5 top-2.5 p-1 text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] rounded-[2px] cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>

              <div className="flex items-center gap-2 text-[12.5px] mb-2 pr-6">
                <span className="text-[#4B5563] font-medium">Name</span>
                <span className="text-[#222222] truncate">{selectedTable.name}</span>
              </div>

              {activeRel && leftTable && rightTable ? (
                <>
                  <p className="text-[12px] text-[#374151] mb-3.5 leading-snug">
                    <span className="font-semibold">
                      How do relationships differ from joins?
                    </span>{' '}
                    <span className="text-[#1D6FA5] hover:underline cursor-pointer">
                      Learn more
                    </span>
                  </p>

                  {/* Field mapping conditions */}
                  <div className="space-y-2.5 mb-3">
                    {activeRel.conditions.map((cond, idx) => (
                      <div key={cond.id} className="grid grid-cols-[1fr_56px_1fr_auto] gap-2 items-end">
                        <div className="min-w-0">
                          {idx === 0 && (
                            <div className="text-[11.5px] text-[#4B5563] mb-1 truncate">
                              {leftTable.name}
                            </div>
                          )}
                          <div className="relative">
                            <select
                              value={cond.leftField}
                              onChange={(e) =>
                                handleConditionChange(cond.id, {
                                  leftField: e.target.value,
                                })
                              }
                              className="w-full appearance-none bg-white border-b border-[#C9CED4] pb-1 pr-5 text-[12px] text-[#222222] focus:outline-none focus:border-[#4A8FE0] cursor-pointer truncate"
                            >
                              {(leftTable.columns ?? []).map((col) => (
                                <option key={col.name} value={col.name}>
                                  {col.name}
                                </option>
                              ))}
                            </select>
                            <ChevronDown className="w-3 h-3 text-[#4B5563] pointer-events-none absolute right-0.5 bottom-1.5" />
                          </div>
                        </div>

                        <div>
                          {idx === 0 && (
                            <div className="text-[11.5px] text-[#4B5563] mb-1">
                              Operator
                            </div>
                          )}
                          <div className="relative">
                            <select
                              value={cond.operator}
                              onChange={(e) =>
                                handleConditionChange(cond.id, {
                                  operator: e.target.value as JoinOperator,
                                })
                              }
                              className="w-full appearance-none bg-white border-b border-[#C9CED4] pb-1 pr-4 text-[12px] text-[#222222] focus:outline-none focus:border-[#4A8FE0] cursor-pointer"
                            >
                              {OPERATORS.map((op) => (
                                <option key={op} value={op}>
                                  {op}
                                </option>
                              ))}
                            </select>
                            <ChevronDown className="w-3 h-3 text-[#4B5563] pointer-events-none absolute right-0.5 bottom-1.5" />
                          </div>
                        </div>

                        <div className="min-w-0">
                          {idx === 0 && (
                            <div className="text-[11.5px] text-[#4B5563] mb-1 truncate">
                              {rightTable.name}
                            </div>
                          )}
                          <div className="relative">
                            <select
                              value={cond.rightField}
                              onChange={(e) =>
                                handleConditionChange(cond.id, {
                                  rightField: e.target.value,
                                })
                              }
                              className="w-full appearance-none bg-white border-b border-[#C9CED4] pb-1 pr-5 text-[12px] text-[#222222] focus:outline-none focus:border-[#4A8FE0] cursor-pointer truncate"
                            >
                              {(rightTable.columns ?? []).map((col) => (
                                <option key={col.name} value={col.name}>
                                  {col.name}
                                </option>
                              ))}
                            </select>
                            <ChevronDown className="w-3 h-3 text-[#4B5563] pointer-events-none absolute right-0.5 bottom-1.5" />
                          </div>
                        </div>

                        {activeRel.conditions.length > 1 ? (
                          <button
                            type="button"
                            onClick={() => handleRemoveCondition(cond.id)}
                            title="Remove field condition"
                            className="p-0.5 text-[#9CA3AF] hover:text-[#DC2626] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <span className="w-4" />
                        )}
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleAddCondition}
                    className="inline-flex items-center gap-1.5 text-[12px] font-normal text-[#4B5563] hover:text-[#1D6FA5] w-fit mb-4 cursor-pointer"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>Add more fields</span>
                  </button>

                  {/* Performance Options accordion */}
                  <div className="pt-2 border-t border-[#F0F0F0]">
                    <button
                      type="button"
                      onClick={() => setPerfOpen((prev) => !prev)}
                      className="flex items-center gap-1.5 text-[12px] font-semibold text-[#374151] hover:text-[#111827] cursor-pointer"
                    >
                      <ChevronRight
                        className={`w-3.5 h-3.5 transition-transform ${
                          perfOpen ? 'rotate-90' : ''
                        }`}
                      />
                      <span>Performance Options</span>
                    </button>

                    {perfOpen && (
                      <div className="mt-2.5 pl-4 space-y-2 text-[11.5px] text-[#4B5563]">
                        <div className="flex items-center justify-between gap-2">
                          <span>Cardinality</span>
                          <select
                            value={activeRel.cardinality}
                            onChange={(e) =>
                              onUpdateRelationship({
                                ...activeRel,
                                cardinality: e.target.value as 'Many' | 'One',
                              })
                            }
                            className="bg-white border border-[#D1D5DB] rounded-[2px] px-1.5 py-0.5 text-[11.5px] text-[#222222]"
                          >
                            <option value="Many">Many</option>
                            <option value="One">One</option>
                          </select>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span>Referential Integrity</span>
                          <select
                            value={activeRel.referentialIntegrity}
                            onChange={(e) =>
                              onUpdateRelationship({
                                ...activeRel,
                                referentialIntegrity: e.target.value as 'Some' | 'All',
                              })
                            }
                            className="bg-white border border-[#D1D5DB] rounded-[2px] px-1.5 py-0.5 text-[11.5px] text-[#222222]"
                          >
                            <option value="Some">Some records match</option>
                            <option value="All">All records match</option>
                          </select>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Subtle bottom accent bar mirroring screenshot */}
                  <div className="mt-auto pt-4">
                    <div className="h-[3px] w-[140px] bg-[#9B1C1C]/90 rounded-full" />
                  </div>
                </>
              ) : (
                <div className="text-[12px] text-[#6B7280] leading-relaxed mt-2">
                  Drag another table onto the canvas to define a relationship with{' '}
                  <span className="font-medium text-[#222222]">{selectedTable.name}</span>.
                </div>
              )}
            </div>
          ) : (
            <div className="w-[26px] border-r border-[#DCDCDC] bg-[#FAFAFA] flex flex-col items-center pt-2 flex-shrink-0">
              <button
                type="button"
                onClick={() => setIsRelPanelOpen(true)}
                title="Expand relationship panel"
                className="p-1 text-[#6B7280] hover:text-[#111827] hover:bg-[#EAEAEA] rounded-[2px] cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Data Preview Grid */}
          <div className="flex-1 overflow-auto bg-white min-w-0">
            {columns.length > 0 ? (
              <table className="w-max min-w-full border-collapse text-[12px]">
                <thead className="sticky top-0 z-10 bg-white">
                  <tr>
                    {columns.map((col) => (
                      <th
                        key={col.name}
                        className="text-left align-top font-normal border-b border-r border-[#E2E4E7] px-2.5 py-2 min-w-[108px] max-w-[220px] bg-[#FFFFFF]"
                      >
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <DataTypeBadge type={col.type} />
                          <ChevronDown className="w-3 h-3 text-[#6B7280] flex-shrink-0" />
                        </div>
                        <div className="text-[10.5px] font-normal text-[#6B7280] leading-tight truncate">
                          {selectedTable.name}
                        </div>
                        <div className="text-[12px] font-semibold text-[#222222] leading-tight mt-0.5 truncate">
                          {col.name}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((row, rowIdx) => (
                    <tr
                      key={rowIdx}
                      className="hover:bg-[#F5F9FD] transition-colors"
                    >
                      {columns.map((col) => {
                        const value = row[col.name];
                        const isNumeric = col.type === 'number';
                        return (
                          <td
                            key={col.name}
                            title={value === null || value === undefined ? '' : String(value)}
                            className={`border-b border-r border-[#E8EAED] px-2.5 py-1.5 text-[#333333] whitespace-nowrap max-w-[220px] truncate ${
                              isNumeric ? 'text-right tabular-nums' : 'text-left'
                            }`}
                          >
                            {value === null || value === undefined ? (
                              <span className="text-[#9CA3AF] italic">null</span>
                            ) : (
                              String(value)
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                  {visibleRows.length === 0 && (
                    <tr>
                      <td
                        colSpan={columns.length}
                        className="px-4 py-8 text-center text-[#9CA3AF]"
                      >
                        This sheet has no data rows.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            ) : (
              <div className="h-full flex items-center justify-center text-[13px] text-[#9CA3AF] px-6 text-center">
                No column preview available for {selectedTable.name}. Upload an Excel file
                to inspect its columns and rows.
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
