interface WorkspaceMenuBarProps {
  items: string[];
  onItemClick?: (item: string) => void;
}

export function WorkspaceMenuBar({ items, onItemClick }: WorkspaceMenuBarProps) {
  return (
    <header className="h-[26px] bg-white border-b border-[#E5E7EB] flex items-center px-1.5 flex-shrink-0 select-none">
      <nav aria-label="Workspace menu" className="flex items-center gap-0.5">
        {items.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => onItemClick?.(item)}
            className="px-2 py-0.5 text-[12px] font-normal leading-tight text-[#333333] hover:bg-[#E5F1FB] hover:text-[#111111] rounded-[2px] transition-colors cursor-default"
          >
            {item}
          </button>
        ))}
      </nav>
    </header>
  );
}
