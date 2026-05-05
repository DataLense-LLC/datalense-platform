import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Award,
  Database,
  Eye,
  Heart,
  Lightbulb,
  Maximize2,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import type { SavedDashboardPayload } from '../workspace/dashboard/types';
import { DashboardThumbnail } from './DashboardThumbnail';
import {
  deleteDashboard,
  FEATURED_BUSINESS_DASHBOARDS,
  FEATURED_DATA_APPS,
  formatViewCount,
  incrementLikes,
  listDashboards,
  reconstructDataSource,
  type StorageSource,
} from './dashboardApi';

function pickThumbnailVariant(item: SavedDashboardPayload) {
  switch (item.id) {
    case 'showcase-superstore-reimagined':
      return 'reimagined' as const;
    case 'showcase-fluxwell-exec-pulse':
      return 'fluxwell' as const;
    case 'showcase-web-growth-desk':
      return 'web-growth' as const;
    case 'showcase-netflix-catalog':
      return 'netflix' as const;
    case 'showcase-help-desk':
      return 'help-desk' as const;
    case 'showcase-occupancy-turnover':
      return 'occupancy' as const;
    case 'showcase-medical-devices':
      return 'medical' as const;
    default:
      return 'superstore' as const;
  }
}

interface DashboardCardProps {
  dashboard: SavedDashboardPayload;
  isSaved?: boolean;
  onView: (dashboard: SavedDashboardPayload) => void;
  onEdit: (dashboard: SavedDashboardPayload) => void;
  onLike: (dashboard: SavedDashboardPayload) => void;
  onDelete?: (dashboard: SavedDashboardPayload) => void;
}

function DashboardCard({
  dashboard,
  isSaved = false,
  onView,
  onEdit,
  onLike,
  onDelete,
}: DashboardCardProps) {
  return (
    <article className="bg-white border border-[#E2E5E9] rounded-[6px] overflow-hidden shadow-[0_1px_4px_rgba(15,23,42,0.06)] hover:shadow-[0_6px_18px_rgba(15,23,42,0.1)] transition-shadow flex flex-col">
      {/* Preview Thumbnail (clicks open full screen) */}
      <button
        type="button"
        onClick={() => onView(dashboard)}
        className="relative aspect-[16/9] w-full overflow-hidden border-b border-[#EAECF0] bg-[#F8FAFC] group cursor-pointer block text-left"
      >
        <DashboardThumbnail variant={pickThumbnailVariant(dashboard)} />
        <div className="absolute inset-0 bg-[#1E3A5F]/0 group-hover:bg-[#1E3A5F]/20 transition-colors flex items-center justify-center">
          <span className="opacity-0 group-hover:opacity-100 transition-opacity bg-white/95 text-[#1F2937] text-[11.5px] font-semibold px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 shadow">
            <Maximize2 className="w-3.5 h-3.5" />
            <span>View Full Screen</span>
          </span>
        </div>
        <span className="absolute right-2.5 bottom-2.5 px-2 py-0.5 rounded-full bg-white/90 border border-[#E2E5E9] text-[11px] font-medium text-[#374151] inline-flex items-center gap-1 shadow-sm">
          <Eye className="w-3 h-3 text-[#6B7280]" />
          <span>{formatViewCount(dashboard.viewsCount ?? 0)}</span>
        </span>
      </button>

      {/* Card Body */}
      <div className="p-4 flex-1 flex flex-col">
        <button
          type="button"
          onClick={() => onView(dashboard)}
          className="text-left text-[14.5px] font-semibold text-[#111827] hover:text-[#1D6FA5] transition-colors line-clamp-1 cursor-pointer"
        >
          {dashboard.title}
        </button>
        <p className="text-[12.5px] text-[#6B7280] mt-0.5 truncate">
          {dashboard.author}
          {isSaved && dashboard.dataSourceName ? ` · ${dashboard.dataSourceName}` : ''}
        </p>

        {/* Actions Footer matching Image 4 */}
        <div className="mt-auto pt-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onLike(dashboard)}
              title="Like dashboard"
              className="w-7 h-7 rounded-full border border-[#DCE1E7] flex items-center justify-center text-[#3B82B6] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
            >
              <Heart className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onEdit(dashboard)}
              title="Edit in Workspace"
              className="w-7 h-7 rounded-full border border-[#DCE1E7] flex items-center justify-center text-[#4B5563] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onView(dashboard)}
              title="Insights & Annotations"
              className="w-7 h-7 rounded-full border border-[#DCE1E7] flex items-center justify-center text-[#4B5563] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
            >
              <Lightbulb className="w-3.5 h-3.5" />
            </button>
            <span className="inline-flex items-center gap-1 text-[11.5px] text-[#6B7280] ml-1 tabular-nums">
              <Award className="w-3.5 h-3.5 text-[#3B82B6]" />
              {dashboard.likesCount ?? 0}
            </span>
          </div>

          <div className="flex items-center gap-1">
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
            <button
              type="button"
              onClick={() => onView(dashboard)}
              title="Open full screen"
              className="p-1 text-[#9CA3AF] hover:text-[#F59E0B] rounded-[3px] transition-colors cursor-pointer"
            >
              <Star className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

export function PublicProfilePage() {
  const navigate = useNavigate();
  const [savedDashboards, setSavedDashboards] = useState<SavedDashboardPayload[]>([]);
  const [storageSource, setStorageSource] = useState<StorageSource>('backend');
  const [query, setQuery] = useState('');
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

  const matchesQuery = (item: SavedDashboardPayload) => {
    if (!normalizedQuery) return true;
    return (
      item.title.toLowerCase().includes(normalizedQuery) ||
      item.author.toLowerCase().includes(normalizedQuery) ||
      item.dataSourceName.toLowerCase().includes(normalizedQuery) ||
      item.category.toLowerCase().includes(normalizedQuery)
    );
  };

  const filteredSaved = useMemo(
    () => savedDashboards.filter(matchesQuery),
    [savedDashboards, normalizedQuery]
  );

  const filteredApps = useMemo(
    () => FEATURED_DATA_APPS.filter(matchesQuery),
    [normalizedQuery]
  );

  const filteredBusiness = useMemo(
    () => FEATURED_BUSINESS_DASHBOARDS.filter(matchesQuery),
    [normalizedQuery]
  );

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
    navigate('/workspace/home', {
      state: {
        dataSource,
        editDashboard: dashboard,
        openDashboardTab: true,
      },
    });
  };

  const handleCreateDashboard = () => {
    navigate('/workspace/home', {
      state: { openDashboardTab: true },
    });
  };

  const handleLike = async (dashboard: SavedDashboardPayload) => {
    if (!dashboard.id) return;
    const optimisticLikes = (dashboard.likesCount ?? 0) + 1;
    setSavedDashboards((prev) =>
      prev.map((item) =>
        item.id === dashboard.id ? { ...item, likesCount: optimisticLikes } : item
      )
    );
    const serverLikes = await incrementLikes(dashboard.id);
    if (serverLikes !== null) {
      setSavedDashboards((prev) =>
        prev.map((item) =>
          item.id === dashboard.id ? { ...item, likesCount: serverLikes } : item
        )
      );
    }
  };

  const handleDelete = async (dashboard: SavedDashboardPayload) => {
    if (!dashboard.id) return;
    await deleteDashboard(dashboard.id);
    setSavedDashboards((prev) => prev.filter((item) => item.id !== dashboard.id));
  };

  return (
    <div className="min-h-screen bg-[#FFFFFF] flex flex-col">
      {/* Top Public Profile Header matching Image 4 */}
      <header className="h-[64px] bg-white border-b border-[#E5E7EB] px-6 lg:px-12 flex items-center justify-between gap-4 sticky top-0 z-30">
        <div className="flex items-center gap-6 flex-shrink-0">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-1.5 cursor-pointer"
          >
            <span className="text-[20px] font-bold tracking-tight text-[#1E3A5F]">
              +datalense
            </span>
            <span className="text-[20px] font-light tracking-tight text-[#1B96FF]">
              public
            </span>
          </button>

          <nav className="hidden md:flex items-center gap-5 text-[13.5px] font-medium text-[#374151]">
            <button
              type="button"
              onClick={() => navigate('/workspace')}
              className="hover:text-[#1D6FA5] transition-colors cursor-pointer"
            >
              Create
            </button>
            <button
              type="button"
              onClick={handleCreateDashboard}
              className="hover:text-[#1D6FA5] transition-colors cursor-pointer"
            >
              Superstore Studio
            </button>
          </nav>
        </div>

        {/* Search Input */}
        <div className="flex-1 max-w-[460px] relative">
          <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search for dashboards, authors, data sources, and tags"
            className="w-full pl-9 pr-3 py-2 text-[13px] text-[#1F2937] bg-white border border-[#9CA3AF] rounded-[4px] focus:outline-none focus:border-[#1D6FA5]"
          />
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5 flex-shrink-0">
          <button
            type="button"
            onClick={handleCreateDashboard}
            className="px-3.5 py-2 bg-[#0176D3] hover:bg-[#0160AD] text-white text-[13px] font-semibold rounded-[4px] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Dashboard</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/workspace')}
            className="px-3.5 py-2 bg-white hover:bg-[#F3F4F6] text-[#0176D3] border border-[#0176D3] text-[13px] font-semibold rounded-[4px] transition-colors cursor-pointer hidden sm:inline-flex"
          >
            Upload Excel
          </button>
        </div>
      </header>

      {/* Main Gallery Content */}
      <main className="max-w-[1320px] w-full mx-auto px-6 lg:px-10 py-9 space-y-12 flex-1">
        {/* Saved Dashboards (PostgreSQL / Local) */}
        <section>
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
            <div>
              <h1 className="text-[22px] font-bold text-[#111827] tracking-tight">
                My Saved Dashboards
              </h1>
              <p className="text-[13.5px] text-[#4B5563] mt-1 flex items-center gap-2">
                <span>
                  Dashboards saved from your workspace appear here. Click any card to view in full screen.
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${
                    storageSource === 'backend'
                      ? 'bg-[#DCFCE7] text-[#166534]'
                      : 'bg-[#FEF3C7] text-[#92400E]'
                  }`}
                >
                  <Database className="w-3 h-3" />
                  {storageSource === 'backend'
                    ? 'PostgreSQL connected'
                    : 'Local preview storage'}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={handleCreateDashboard}
              className="text-[13px] font-semibold text-[#111827] hover:text-[#1D6FA5] cursor-pointer"
            >
              Create New
            </button>
          </div>

          {loading ? (
            <div className="py-10 text-center text-[13.5px] text-[#6B7280]">
              Loading saved dashboards...
            </div>
          ) : filteredSaved.length === 0 ? (
            <div className="border border-dashed border-[#CBD5E1] rounded-[6px] px-6 py-8 text-center bg-[#F8FAFC]">
              <p className="text-[14px] text-[#374151] font-medium">
                {normalizedQuery
                  ? 'No saved dashboards match your search.'
                  : 'No saved dashboards yet.'}
              </p>
              <p className="text-[12.5px] text-[#6B7280] mt-1">
                Open the Superstore Dashboard studio, customize filters or annotations, and click Save to Public Profile.
              </p>
              <button
                type="button"
                onClick={handleCreateDashboard}
                className="mt-4 px-4 py-2 bg-[#2D5E7D] hover:bg-[#244E68] text-white text-[12.5px] font-semibold rounded-[4px] cursor-pointer"
              >
                Open Superstore Dashboard
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {filteredSaved.map((dashboard) => (
                <DashboardCard
                  key={dashboard.id}
                  dashboard={dashboard}
                  isSaved
                  onView={handleViewFullScreen}
                  onEdit={handleEditDashboard}
                  onLike={handleLike}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          )}
        </section>

        {/* Data Apps Section matching Image 4 */}
        <section>
          <div className="flex items-baseline justify-between gap-4 mb-5">
            <div>
              <h2 className="text-[22px] font-bold text-[#111827] tracking-tight">
                DataLense Data Apps
              </h2>
              <p className="text-[13.5px] text-[#4B5563] mt-1">
                Explore interactive Superstore dashboards with descriptive, prescriptive, and annotated views.
              </p>
            </div>
            <span className="text-[13px] font-semibold text-[#111827]">
              See All
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {filteredApps.map((dashboard) => (
              <DashboardCard
                key={dashboard.id}
                dashboard={dashboard}
                onView={handleViewFullScreen}
                onEdit={handleEditDashboard}
                onLike={handleLike}
              />
            ))}
          </div>
        </section>

        {/* Business Dashboards Section matching Image 4 */}
        <section>
          <div className="flex items-baseline justify-between gap-4 mb-5">
            <div>
              <h2 className="text-[22px] font-bold text-[#111827] tracking-tight">
                Business Dashboards
              </h2>
              <p className="text-[13.5px] text-[#4B5563] mt-1">
                See how to track KPIs and inspire data-informed business decisions.
              </p>
            </div>
            <span className="text-[13px] font-semibold text-[#111827]">
              See All
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {filteredBusiness.map((dashboard) => (
              <DashboardCard
                key={dashboard.id}
                dashboard={dashboard}
                onView={handleViewFullScreen}
                onEdit={handleEditDashboard}
                onLike={handleLike}
              />
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
