import { useNavigate } from 'react-router';

interface PauseMenuProps {
  open: boolean;
  onContinue: () => void;
}

export function PauseMenu({ open, onContinue }: PauseMenuProps) {
  const navigate = useNavigate();

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Game paused"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm select-none"
    >
      <div className="w-[260px] rounded-xl border border-white/15 bg-slate-900/92 p-5 shadow-2xl flex flex-col gap-3">
        <button
          type="button"
          onClick={onContinue}
          className="w-full py-2.5 rounded-lg bg-white text-slate-900 text-sm font-semibold hover:bg-slate-200 transition-colors cursor-pointer"
        >
          Continue
        </button>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="w-full py-2.5 rounded-lg border border-white/20 bg-white/5 text-white text-sm font-semibold hover:bg-red-600/85 hover:border-red-500 transition-colors cursor-pointer"
        >
          Quit
        </button>
      </div>
    </div>
  );
}
