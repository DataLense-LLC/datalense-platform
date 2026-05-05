import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { SuperstoreDashboard } from '../workspace/dashboard';
import type { SavedDashboardPayload } from '../workspace/dashboard/types';
import {
  getDashboard,
  incrementViews,
  reconstructDataSource,
  updateDashboard,
} from './dashboardApi';

export function DashboardFullscreenPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const stateDashboard = (
    location.state as { dashboard?: SavedDashboardPayload } | null
  )?.dashboard;

  const [dashboard, setDashboard] = useState<SavedDashboardPayload | null>(
    stateDashboard && stateDashboard.id === id ? stateDashboard : null
  );
  const [loading, setLoading] = useState<boolean>(!dashboard);
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }

    let active = true;
    const load = async () => {
      if (!stateDashboard || stateDashboard.id !== id) {
        const result = await getDashboard(id);
        if (!active) return;
        setDashboard(result.dashboard);
      }
      setLoading(false);
      await incrementViews(id);
    };

    load();
    return () => {
      active = false;
    };
  }, [id, stateDashboard]);

  const dataSource = useMemo(
    () => reconstructDataSource(dashboard?.datasetJson, dashboard?.dataSourceName),
    [dashboard]
  );

  const handleEdit = () => {
    if (!dashboard) return;
    navigate('/workspace/home', {
      state: {
        dataSource,
        editDashboard: dashboard,
        openDashboardTab: true,
      },
    });
  };

  const handleSave = async (payload: SavedDashboardPayload) => {
    if (!dashboard?.id) return;
    setIsSaving(true);
    setSaveStatus(null);
    try {
      const result = await updateDashboard(dashboard.id, payload);
      setDashboard(result.dashboard);
      setSaveStatus(
        result.source === 'backend'
          ? 'Saved to PostgreSQL'
          : 'Saved locally (backend offline)'
      );
      if (result.dashboard.id && result.dashboard.id !== id) {
        navigate(`/public-profile/${encodeURIComponent(result.dashboard.id)}`, {
          replace: true,
          state: { dashboard: result.dashboard },
        });
      }
    } finally {
      setIsSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-[#F8FAFC] gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-[#2D5E7D]" />
        <p className="text-[13.5px] text-[#4B5563]">Loading dashboard...</p>
      </div>
    );
  }

  if (!dashboard) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-[#F8FAFC] px-6 text-center">
        <h1 className="text-[20px] font-semibold text-[#111827]">
          Dashboard not found
        </h1>
        <p className="text-[13.5px] text-[#6B7280] mt-2 max-w-[400px]">
          This dashboard may have been deleted or the backend database is not running.
        </p>
        <button
          type="button"
          onClick={() => navigate('/public-profile')}
          className="mt-5 px-4 py-2 bg-[#2D5E7D] hover:bg-[#234C66] text-white text-[13px] font-semibold rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Public Profile</span>
        </button>
      </div>
    );
  }

  return (
    <SuperstoreDashboard
      dataSource={dataSource}
      initialDashboard={dashboard}
      isFullScreen
      onExitFullScreen={() => navigate('/public-profile')}
      onEditDashboard={handleEdit}
      onSaveToProfile={handleSave}
      isSaving={isSaving}
      saveStatus={saveStatus}
    />
  );
}
