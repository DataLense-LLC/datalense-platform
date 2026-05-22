import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router';
import {
  Check,
  Database,
  LogOut,
  Maximize2,
  Pencil,
  Plus,
  Search,
  Share2,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../auth';
import type { SavedDashboardPayload } from '../workspace/dashboard/types';
import { DashboardThumbnail } from './DashboardThumbnail';
import { ExportMenu } from './ExportMenu';
import {
  deleteDashboard,
  FEATURED_BUSINESS_DASHBOARDS,
  listDashboards,
  parseComposedDashboardState,
  parseWorksheetState,
  reconstructDataSource,
  type StorageSource,
} from './dashboardApi';

const STARTER_TEMPLATE = FEATURED_BUSINESS_DASHBOARDS[0];

interface DashboardCardProps {
  dashboard: SavedDashboardPayload;
  isSaved?: boolean;
  isCopied?: boolean;
  onView: (dashboard: SavedDashboardPayload) => void;
  onEdit: (dashboard: SavedDashboardPayload) => void;
  onShare: (dashboard: SavedDashboardPayload) => void;
  onExported: (label: string, fileName: string) => void;
  onDelete?: (dashboard: SavedDashboardPayload) => void;
}

function DashboardCard({
  dashboard,
  isSaved = false,
  isCopied = false,
  onView,
  onEdit,
  onShare,
  onExported,
  onDelete,
}: DashboardCardProps) {
  const worksheetState = parseWorksheetState(dashboard);
  const composedState = parseComposedDashboardState(dashboard);
  const thumbnailVariant = worksheetState
    ? (`worksheet-${worksheetState.chartKind}` as const)
    : composedState
      ? ('composed-dashboard' as const)
      : ('superstore' as const);
  const badgeText = worksheetState
    ? 'Worksheet'
    : composedState
      ? `Dashboard (${composedState.placedSheetIds.length})`
      : 'Dashboard';

  return (
    <article className="bg-white border border-[#E2E5E9] rounded-[6px] shadow-[0_1px_4px_rgba(15,23,42,0.06)] hover:shadow-[0_6px_18px_rgba(15,23,42,0.1)] transition-shadow flex flex-col">
      {/* Click thumbnail to open full screen */}
      <button
        type="button"
        onClick={() => onView(dashboard)}
        className="relative aspect-[16/9] w-full overflow-hidden rounded-t-[6px] border-b border-[#EAECF0] bg-[#F8FAFC] group cursor-pointer block text-left"
      >
        <DashboardThumbnail variant={thumbnailVariant} />
        <div className="absolute inset-0 bg-[#1E3A5F]/0 group-hover:bg-[#1E3A5F]/20 transition-colors flex items-center justify-center">
          <span className="opacity-0 group-hover:opacity-100 transition-opacity bg-white/95 text-[#1F2937] text-[11.5px] font-semibold px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 shadow">
            <Maximize2 className="w-3.5 h-3.5" />
            <span>View Full Screen</span>
          </span>
        </div>
        {isSaved && (
          <span className="absolute left-2.5 top-2.5 px-2 py-0.5 rounded-full bg-white/90 border border-[#DCE1E7] text-[10px] font-semibold text-[#334155]">
            {badgeText}
          </span>
        )}
      </button>

      <div className="p-4 flex-1 flex flex-col">
        <button
          type="button"
          onClick={() => onView(dashboard)}
          className="text-left text-[14.5px] font-semibold text-[#111827] hover:text-[#1D6FA5] transition-colors line-clamp-1 cursor-pointer"
        >
          {dashboard.title}
        </button>
        <p className="text-[12px] text-[#6B7280] mt-0.5 truncate">
          {dashboard.dataSourceName}
        </p>

        <div className="mt-auto pt-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onView(dashboard)}
              className="px-2.5 py-1 text-[11.5px] font-medium bg-[#2D5E7D] hover:bg-[#234C66] text-white rounded-[3px] inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <Maximize2 className="w-3 h-3" />
              <span>View</span>
            </button>
            <button
              type="button"
              onClick={() => onEdit(dashboard)}
              className="px-2.5 py-1 text-[11.5px] font-medium border border-[#D1D5DB] hover:bg-[#F3F4F6] text-[#374151] rounded-[3px] inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <Pencil className="w-3 h-3" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => onShare(dashboard)}
              title="Copy interactive share link"
              className="p-1.5 border border-[#D1D5DB] hover:bg-[#F3F4F6] text-[#374151] rounded-[3px] transition-colors cursor-pointer"
            >
              {isCopied ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Share2 className="w-3.5 h-3.5" />}
            </button>
            <ExportMenu dashboard={dashboard} onExported={onExported} />
          </div>

          {isSaved && onDelete && (
            <button
              type="button"
              onClick={() => onDelete(dashboard)}
              title="Delete saved dashboard"
              className="p-1 text-[#9CA3AF] hover:text-[#DC2626] rounded-[3px] transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export function PublicProfilePage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [savedDashboards, setSavedDashboards] = useState<SavedDashboardPayload[]>([]);
  const [storageSource, setStorageSource] = useState<StorageSource>('backend');
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    listDashboards().then(({ dashboards, source }) => {
      if (!active) return;
      setSavedDashboards(dashboards);
      setStorageSource(source);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredSaved = useMemo(() => {
    if (!normalizedQuery) return savedDashboards;
    return savedDashboards.filter(
      (item) =>
        item.title.toLowerCase().includes(normalizedQuery) ||
        item.dataSourceName.toLowerCase().includes(normalizedQuery)
    );
  }, [savedDashboards, normalizedQuery]);

  const handleViewFullScreen = (dashboard: SavedDashboardPayload) => {
    if (!dashboard.id) return;
    navigate(`/public-profile/${encodeURIComponent(dashboard.id)}`, {
      state: { dashboard },
    });
  };

  const handleEditDashboard = (dashboard: SavedDashboardPayload) => {
    const dataSource = reconstructDataSource(
      dashboard.datasetJson,
      dashboard.dataSourceName
    );
    const isWorksheet = Boolean(parseWorksheetState(dashboard));
    navigate('/workspace/home', {
      state: {
        dataSource,
        editDashboard: dashboard,
        openDashboardTab: !isWorksheet,
      },
    });
  };

  const handleCreateDashboard = () => {
    navigate('/workspace/home', {
      state: { openDashboardTab: true },
    });
  };

  const handleShare = async (dashboard: SavedDashboardPayload) => {
    if (!dashboard.id) return;
    const url = `${window.location.origin}/public-profile/${encodeURIComponent(dashboard.id)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(dashboard.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === dashboard.id ? null : prev)), 2000);
    } catch {
      // clipboard permission unavailable
    }
  };

  const handleExported = (label: string, fileName: string) => {
    setExportNotice(`Exported ${label}: ${fileName}`);
    window.setTimeout(() => setExportNotice(null), 3500);
  };

  const handleDelete = async (dashboard: SavedDashboardPayload) => {
    if (!dashboard.id) return;
    await deleteDashboard(dashboard.id);
    setSavedDashboards((prev) => prev.filter((item) => item.id !== dashboard.id));
  };

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Minimal Header */}
      <header className="h-[60px] bg-white border-b border-[#E5E7EB] px-6 lg:px-10 flex items-center justify-between gap-4 sticky top-0 z-30">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="flex items-center gap-1.5 cursor-pointer flex-shrink-0"
        >
          <span className="text-[19px] font-bold tracking-tight text-[#1E3A5F]">
            +datalense
          </span>
          <span className="text-[19px] font-light tracking-tight text-[#1B96FF]">
            dashboards
          </span>
        </button>

        <div className="flex-1 max-w-[420px] relative">
          <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search saved dashboards"
            className="w-full pl-9 pr-3 py-1.5 text-[13px] text-[#1F2937] bg-white border border-[#CBD5E1] rounded-[4px] focus:outline-none focus:border-[#1D6FA5]"
          />
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={() => navigate('/workspace')}
            className="px-3 py-1.5 bg-white hover:bg-[#F3F4F6] text-[#2D5E7D] border border-[#CBD5E1] text-[12.5px] font-medium rounded-[4px] transition-colors cursor-pointer hidden sm:inline-flex"
          >
            Connect Data
          </button>
          <button
            type="button"
            onClick={handleCreateDashboard}
            className="px-3.5 py-1.5 bg-[#0176D3] hover:bg-[#0160AD] text-white text-[12.5px] font-semibold rounded-[4px] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Dashboard</span>
          </button>
          {user ? (
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('/');
              }}
              title={`Sign out (${user.email})`}
              className="p-1.5 border border-[#CBD5E1] rounded-[4px] text-[#4B5563] hover:text-[#DC2626] hover:border-[#FCA5A5] transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                navigate('/auth?mode=login', { state: { from: { pathname: '/public-profile' } } })
              }
              className="px-3 py-1.5 border border-[#CBD5E1] rounded-[4px] text-[12.5px] font-medium text-[#2D5E7D] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
            >
              Sign In
            </button>
          )}
        </div>
      </header>

      <main className="max-w-[1280px] w-full mx-auto px-6 lg:px-10 py-8 space-y-10 flex-1">
        {exportNotice && (
          <div className="px-4 py-2.5 rounded-[6px] bg-[#DCFCE7] border border-[#86EFAC] text-[#166534] text-[13px] font-medium">
            {exportNotice}
          </div>
        )}

        {/* Saved Dashboards */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <h1 className="text-[20px] font-bold text-[#111827] tracking-tight">
              Saved Dashboards
            </h1>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                storageSource === 'backend'
                  ? 'bg-[#DCFCE7] text-[#166534]'
                  : 'bg-[#FEF3C7] text-[#92400E]'
              }`}
            >
              <Database className="w-3 h-3" />
              {storageSource === 'backend'
                ? 'PostgreSQL connected'
                : 'Local storage'}
            </span>
          </div>

          {loading ? (
            <div className="py-10 text-center text-[13.5px] text-[#6B7280]">
              Loading dashboards...
            </div>
          ) : filteredSaved.length === 0 ? (
            <div className="border border-dashed border-[#CBD5E1] rounded-[6px] px-6 py-8 text-center bg-[#F8FAFC]">
              <p className="text-[14px] text-[#374151] font-medium">
                {normalizedQuery
                  ? 'No saved dashboards match your search.'
                  : 'No saved dashboards yet.'}
              </p>
              <p className="text-[12.5px] text-[#6B7280] mt-1">
                Press <kbd className="px-1.5 py-0.5 bg-white border border-[#D1D5DB] rounded text-[11px]">Ctrl+S</kbd> in the workspace to save your current dashboard here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {filteredSaved.map((dashboard) => (
                <DashboardCard
                  key={dashboard.id}
                  dashboard={dashboard}
                  isSaved
                  isCopied={copiedId === dashboard.id}
                  onView={handleViewFullScreen}
                  onEdit={handleEditDashboard}
                  onShare={handleShare}
                  onExported={handleExported}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          )}
        </motion.section>

        {/* Starter Template */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.12 }}
        >
          <h2 className="text-[16px] font-semibold text-[#111827] mb-4">
            Starter Template
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <DashboardCard
              dashboard={STARTER_TEMPLATE}
              isCopied={copiedId === STARTER_TEMPLATE.id}
              onView={handleViewFullScreen}
              onEdit={handleEditDashboard}
              onShare={handleShare}
              onExported={handleExported}
            />
          </div>
        </motion.section>
      </main>
    </div>
  );
}
